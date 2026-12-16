import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { tabVars } from "@/app/nav";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import { AddJobDialog } from "@/features/kits/components/AddJobDialog";
import { MarketPulse } from "@/features/momentum/components/MarketPulse";
import { useRadar } from "@/features/radar/api";
import { useJobList, useToday, type Match, type MatchStatus } from "./api";
import { SearchBanner } from "./components/BriefProgress";
import { JobList } from "./components/JobList";
import { useFindNow } from "./useFindNow";

type Tab = "all" | MatchStatus;

/** How long found jobs stay listed, until the first page says (the server decides). */
const KEPT_DAYS = 14;

/** The three tabs; hidden jobs are reached from a quiet link under the list. */
const TABS: { key: Tab; label: string; empty: string }[] = [
  {
    key: "new",
    label: "New",
    empty: "Nothing new. You've looked at every job.",
  },
  {
    key: "saved",
    label: "Saved",
    empty: "Save jobs you like and they'll wait for you here.",
  },
  { key: "all", label: "All", empty: "" },
];

const HIDDEN_EMPTY = "Jobs you hide go here, in case you change your mind.";

function nextSearch(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("en-MY", {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function Empty({
  title,
  body,
  action,
}: {
  title?: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="max-w-[40rem] py-10">
      {title && <h2 className="type-heading">{title}</h2>}
      <p className={cn("text-ink-2", title && "mt-2")}>{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Index tabs standing on the list's ink rule; the chosen one takes the Jobs green. */
function Tabs({
  tab,
  onChange,
  countFor,
}: {
  tab: Tab;
  onChange: (tab: Tab) => void;
  countFor: (tab: Tab) => number;
}) {
  return (
    <div
      role="tablist"
      aria-label="Show"
      style={tabVars("jobs")}
      className="flex items-end gap-1 border-b-2 border-ink"
    >
      {TABS.map((item) => {
        const selected = tab === item.key;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.key)}
            className={cn(
              "type-tab flex items-center gap-2 rounded-t-[6px] px-4 transition-colors",
              selected
                ? "h-10 bg-[var(--tab)] text-[var(--tab-ink)]"
                : "h-9 bg-surface-2 text-ink-2 hover:bg-surface-3 hover:text-ink",
            )}
          >
            {item.label}
            <span className="type-figure text-[0.8125rem]">
              {countFor(item.key)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function HiddenHeading({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b-2 border-ink pb-3">
      <h2 className="type-heading">Hidden jobs</h2>
      <button
        type="button"
        onClick={onBack}
        className="font-semibold text-chalk hover:underline"
      >
        Back to all jobs
      </button>
    </div>
  );
}

/** Every job Tailr found for you, best match first. */
export function JobsPage() {
  const [tab, setTab] = useState<Tab>("all");
  const list = useJobList(tab);
  const today = useToday();
  const radar = useRadar();
  const { find: findNow, starting } = useFindNow();
  const client = useQueryClient();

  const brief = today.data?.brief;
  const searching = brief?.status === "building";
  const ready = today.data?.radar_ready && today.data?.profile_ready;
  const bar = radar.data?.settings.min_fit ?? 60;
  const next = nextSearch(today.data?.next_brief_at);
  const hiddenView = tab === "dismissed";

  // When a search finishes, show what it found.
  const wasSearching = useRef(searching);
  useEffect(() => {
    if (wasSearching.current && !searching)
      void client.invalidateQueries({ queryKey: ["matches"] });
    wasSearching.current = searching;
  }, [searching, client]);

  const counts = list.data?.pages[0]?.counts ?? {};
  const keptDays = list.data?.pages[0]?.kept_days ?? KEPT_DAYS;
  const countFor = (key: Tab) =>
    key === "all"
      ? (counts.new ?? 0) + (counts.seen ?? 0) + (counts.saved ?? 0)
      : (counts[key] ?? 0);
  const hiddenCount = counts.dismissed ?? 0;
  const items: Match[] = (list.data?.pages ?? [])
    .flatMap((page) => page.items)
    .filter((m) => hiddenView === (m.status === "dismissed"))
    .filter((m) => tab === "all" || hiddenView || m.status === tab);
  const emptyText = hiddenView
    ? HIDDEN_EMPTY
    : (TABS.find((t) => t.key === tab)?.empty ?? "");

  return (
    <div className="mx-auto w-full max-w-[80rem] px-5 pb-16 pt-8 sm:px-8 lg:px-10 xl:px-16 lg:pt-12">
      <header className="max-w-[52rem]">
        <h1 className="type-title">Jobs</h1>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-2">
          Jobs Tailr found for you on LinkedIn and JobStreet, best match first.
          {next && ready ? ` The next search is ${next}.` : ""}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button
            icon={
              <RefreshCw
                className={cn("size-4", searching && "animate-spin")}
              />
            }
            onClick={findNow}
            disabled={searching || starting || !ready}
          >
            {searching ? "Searching" : "Find new jobs now"}
          </Button>
          <AddJobDialog />
          <Link
            to="/preferences"
            className="font-semibold text-chalk underline-offset-4 hover:underline"
          >
            Search settings
          </Link>
        </div>
      </header>

      {searching && brief && (
        <div className="mt-8 max-w-[52rem]">
          <SearchBanner brief={brief} />
        </div>
      )}

      <div className="mt-10 max-w-[56rem]">
        {hiddenView ? (
          <HiddenHeading onBack={() => setTab("all")} />
        ) : (
          <Tabs tab={tab} onChange={setTab} countFor={countFor} />
        )}

        {list.isPending || today.isPending ? (
          <div className="grid min-h-[30vh] place-items-center">
            <Spinner className="size-7 text-ink-3" />
          </div>
        ) : list.isError ? (
          <p role="alert" className="py-6 text-pin">
            {list.error.message}
          </p>
        ) : items.length > 0 ? (
          <>
            <JobList items={items} bar={bar} hidden={hiddenView} />
            {list.hasNextPage && (
              <Button
                variant="secondary"
                className="mt-6"
                loading={list.isFetchingNextPage}
                onClick={() => void list.fetchNextPage()}
              >
                Show older jobs
              </Button>
            )}
          </>
        ) : tab !== "all" ? (
          <Empty body={emptyText} />
        ) : !today.data?.profile_ready ? (
          <Empty
            title="Add your CV first"
            body="Tailr compares every job with your experience, so it needs your CV before it can search."
            action={
              <Button asChild>
                <Link to="/profile">Add my CV</Link>
              </Button>
            }
          />
        ) : !today.data?.radar_ready ? (
          <Empty
            title="Tell Tailr what job you want"
            body="Pick the job titles, places and pay you're after. Tailr then searches LinkedIn and JobStreet and lists the jobs here."
            action={
              <Button asChild>
                <Link to="/preferences">Set up your search</Link>
              </Button>
            }
          />
        ) : searching ? null : (
          <Empty
            title={
              brief ? `No jobs from the last ${keptDays} days` : "No jobs yet"
            }
            body={`Tailr searches every morning${next ? `; the next search is ${next}` : ""}. Or search now: it runs in the background while you carry on.`}
            action={
              <Button onClick={findNow} loading={starting}>
                Find new jobs now
              </Button>
            }
          />
        )}

        {!hiddenView && (
          <p className="mt-6 text-[0.875rem] text-ink-3">
            Jobs stay here for {keptDays} days after Tailr finds them; saved
            jobs and jobs you add stay until you remove them.
            {hiddenCount > 0 && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={() => setTab("dismissed")}
                  className="font-semibold text-ink-2 underline underline-offset-4 hover:text-ink"
                >
                  Show hidden ({hiddenCount})
                </button>
              </>
            )}
          </p>
        )}
      </div>

      {!hiddenView && (
        <div className="mt-16 max-w-[56rem]">
          <MarketPulse />
        </div>
      )}
    </div>
  );
}
