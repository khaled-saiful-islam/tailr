import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { MarketPulse } from "@/features/momentum/components/MarketPulse";
import { useRadar } from "@/features/radar/api";
import { useJobList, useToday, type Match } from "./api";
import { FilterBar, HiddenBar } from "./components/FilterBar";
import { FILTERS, type Tab } from "./filters";
import { JobList } from "./components/JobList";
import { MatchKey, NextSearchTicket } from "./components/JobsAside";
import { JobsHeader } from "./components/JobsHeader";
import { jobsHeadline, jobsLede } from "./format";

/** How long found jobs stay listed, until the first page says (the server decides). */
const KEPT_DAYS = 14;

const HIDDEN_EMPTY = "Jobs you hide go here, in case you change your mind.";

function nextSearch(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("en-MY", {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Refreshes the lists when a search that was running finishes. */
function useRefreshWhenDone(searching: boolean) {
  const client = useQueryClient();
  const wasSearching = useRef(searching);
  useEffect(() => {
    if (wasSearching.current && !searching)
      void client.invalidateQueries({ queryKey: ["matches"] });
    wasSearching.current = searching;
  }, [searching, client]);
}

/** The jobs on screen for a filter, from every page loaded so far. */
function visibleItems(pages: { items: Match[] }[], tab: Tab): Match[] {
  const hiddenView = tab === "dismissed";
  return pages
    .flatMap((page) => page.items)
    .filter((m) => hiddenView === (m.status === "dismissed"))
    .filter((m) => tab === "all" || hiddenView || m.status === tab);
}

function Note({ children }: { children: ReactNode }) {
  return <p className="max-w-[40rem] py-10 text-ink-2">{children}</p>;
}

/** Every job Tailr found for you, best match first, each with its match printed beside it. */
export function JobsPage() {
  const [tab, setTab] = useState<Tab>("all");
  const list = useJobList(tab);
  const today = useToday();
  const radar = useRadar();

  const brief = today.data?.brief;
  const searching = brief?.status === "building";
  const profileReady = Boolean(today.data?.profile_ready);
  const searchReady = Boolean(today.data?.radar_ready);
  const ready = profileReady && searchReady;
  const bar = radar.data?.settings.min_fit ?? 60;
  const next = nextSearch(today.data?.next_brief_at);
  const hiddenView = tab === "dismissed";
  useRefreshWhenDone(searching);

  const loading = list.isPending || today.isPending;
  const counts = list.data?.pages[0]?.counts ?? {};
  const keptDays = list.data?.pages[0]?.kept_days ?? KEPT_DAYS;
  const countFor = (key: Tab) =>
    key === "all"
      ? (counts.new ?? 0) + (counts.seen ?? 0) + (counts.saved ?? 0)
      : (counts[key] ?? 0);
  const total = countFor("all");
  const hiddenCount = counts.dismissed ?? 0;
  const items = visibleItems(list.data?.pages ?? [], tab);
  const headline = jobsHeadline({
    total,
    fresh: counts.new ?? 0,
    profileReady,
    searchReady,
    searchedBefore: Boolean(brief),
    keptDays,
  });

  return (
    <div className="page-wrap pb-16 pt-8 lg:pt-10">
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <JobsHeader
          loading={loading}
          headline={headline}
          lede={jobsLede({ profileReady, searchReady, total, next })}
          profileReady={profileReady}
          searchReady={searchReady}
          brief={brief}
        />

        {ready && (
          <div className="lg:col-start-2 lg:row-start-1 lg:self-start">
            <NextSearchTicket
              nextIso={today.data?.next_brief_at ?? null}
              paused={Boolean(radar.data?.settings.paused)}
            />
          </div>
        )}

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <section aria-labelledby="jobs-list">
            {!hiddenView && (
              <h2 id="jobs-list" className="sr-only">
                Your jobs
              </h2>
            )}
            {(total > 0 || tab !== "all") &&
              (hiddenView ? (
                <HiddenBar onBack={() => setTab("all")} />
              ) : (
                <FilterBar tab={tab} onChange={setTab} countFor={countFor} />
              ))}
            <JobsListBody
              loading={loading}
              error={list.isError ? list.error.message : null}
              onRetry={() => void list.refetch()}
              items={items}
              bar={bar}
              hiddenView={hiddenView}
              tab={tab}
              more={list.hasNextPage}
              fetchingMore={list.isFetchingNextPage}
              onMore={() => void list.fetchNextPage()}
            />
            {!hiddenView && total > 0 && (
              <p className="mt-6 max-w-[44rem] text-[0.875rem] text-ink-2">
                Jobs stay here for {keptDays} days after Tailr finds them; saved
                jobs and jobs you add stay until you remove them.
                {hiddenCount > 0 && (
                  <>
                    {" "}
                    <button
                      type="button"
                      onClick={() => setTab("dismissed")}
                      className="font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
                    >
                      Show the jobs you hid ({hiddenCount})
                    </button>
                  </>
                )}
              </p>
            )}
            {!hiddenView && total === 0 && hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => setTab("dismissed")}
                className="mt-6 inline-flex min-h-10 items-center text-[0.875rem] font-semibold underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
              >
                Show the jobs you hid ({hiddenCount})
              </button>
            )}
          </section>
          {!hiddenView && (
            <div className="mt-16">
              <MarketPulse />
            </div>
          )}
        </div>

        {ready && (
          <aside className="min-w-0 lg:col-start-2 lg:row-start-2">
            <div className="lg:sticky lg:top-6">
              <MatchKey bar={bar} />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

/** The list itself, or what stands in for it while loading, on error, or when empty. */
function JobsListBody({
  loading,
  error,
  onRetry,
  items,
  bar,
  hiddenView,
  tab,
  more,
  fetchingMore,
  onMore,
}: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  items: Match[];
  bar: number;
  hiddenView: boolean;
  tab: Tab;
  more: boolean;
  fetchingMore: boolean;
  onMore: () => void;
}) {
  if (loading)
    return (
      <div className="grid min-h-[30vh] place-items-center">
        <Spinner className="size-7 text-ink-3" label="Loading your jobs" />
      </div>
    );
  if (error)
    return (
      <div role="alert" className="py-8">
        <p className="text-pin">{error}</p>
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  if (items.length === 0) {
    if (hiddenView) return <Note>{HIDDEN_EMPTY}</Note>;
    const empty = FILTERS.find((f) => f.key === tab)?.empty;
    return empty ? <Note>{empty}</Note> : null;
  }
  return (
    <>
      <JobList items={items} bar={bar} hidden={hiddenView} />
      {more && (
        <Button
          variant="secondary"
          className="mt-6"
          loading={fetchingMore}
          onClick={onMore}
        >
          Show older jobs
        </Button>
      )}
    </>
  );
}
