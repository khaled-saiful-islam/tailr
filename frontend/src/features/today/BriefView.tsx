import { CircleAlert, Search } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useToday, type Brief } from "@/features/brief/api";
import { useFindNow } from "@/features/brief/useFindNow";
import { useBoard } from "@/features/tracker/api";
import { NeedsYou } from "@/features/tracker/components/NeedsYou";
import { longDate } from "@/lib/format";
import { BestMatches } from "./BestMatches";
import { NewInLearn } from "./NewInLearn";
import { headline, ledeLine, nextUpdateLabel, searchLine } from "./status";
import { WeekLine } from "./WeekLine";
import { WhileSearching } from "./WhileSearching";

/**
 * Home once you're set up: one fact as the headline, one thing to press, then two lists
 * on the grid: what needs you now, and the best new matches.
 */
export function BriefView() {
  const today = useToday();
  const board = useBoard();
  const { find: findNow, starting } = useFindNow();
  const brief = today.data?.brief;
  const building = brief?.status === "building";
  const next = nextUpdateLabel(today.data?.next_brief_at);
  const hasPreferences = today.data?.radar_ready ?? true;

  return (
    <div className="mx-auto w-full max-w-[80rem] px-5 pb-16 pt-8 sm:px-8 lg:px-10 xl:px-16 lg:pt-12">
      <header className="max-w-[52rem]">
        <h1 className="type-title" aria-live="polite">
          {today.isPending
            ? " "
            : hasPreferences
              ? headline(brief)
              : "Tell Tailr what job you want."}
        </h1>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-2">
          <span className="text-ink">{longDate(new Date())}.</span>{" "}
          {today.isPending
            ? ""
            : hasPreferences
              ? ledeLine(brief, next)
              : "Set your search once and Tailr finds matching jobs every morning."}
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
          {hasPreferences ? (
            <>
              <Button asChild size="lg">
                <Link to="/jobs">See your jobs</Link>
              </Button>
              <button
                type="button"
                onClick={findNow}
                disabled={building || starting}
                className="inline-flex items-center gap-2 font-semibold text-primary underline decoration-[1.5px] underline-offset-4 disabled:text-ink-3 disabled:no-underline dark:text-ink"
              >
                {(building || starting) && <Spinner className="size-4" />}
                {building ? "Searching now" : "Search now"}
              </button>
            </>
          ) : (
            <Button asChild size="lg">
              <Link to="/preferences">Set up your search</Link>
            </Button>
          )}
        </div>
      </header>

      <div className="mt-12 grid gap-x-12 gap-y-12 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <NeedsYou items={board.data?.items ?? []} />
          {today.data && <WeekLine className="mt-6" />}
        </div>
        <div className="xl:col-span-5 xl:border-l xl:border-line xl:pl-12">
          {today.isPending ? (
            <div className="grid min-h-[12rem] place-items-center">
              <Spinner className="size-7 text-ink-3" />
            </div>
          ) : building && brief ? (
            <WhileSearching brief={brief} />
          ) : brief?.status === "failed" ? (
            <Failed brief={brief} onRetry={findNow} retrying={starting} />
          ) : brief && brief.matches.length > 0 ? (
            <Latest brief={brief} />
          ) : hasPreferences ? (
            <NothingYet
              hasSearched={Boolean(brief)}
              onFind={findNow}
              finding={starting}
            />
          ) : null}
          <NewInLearn className="mt-12" />
        </div>
      </div>
    </div>
  );
}

function Latest({ brief }: { brief: Brief }) {
  const line = searchLine(brief);
  return (
    <div>
      <BestMatches matches={brief.matches} total={brief.matches.length} />
      {line && <p className="mt-3 text-[0.875rem] text-ink-3">{line}</p>}
    </div>
  );
}

function Failed({
  brief,
  onRetry,
  retrying,
}: {
  brief: Brief;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <div role="alert" className="border-t-2 border-pin pt-4">
      <p className="flex gap-2.5">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-pin" aria-hidden />
        {brief.error ?? "The job search didn't finish."}
      </p>
      <Button onClick={onRetry} loading={retrying} className="mt-4">
        Try again
      </Button>
    </div>
  );
}

function NothingYet({
  hasSearched,
  onFind,
  finding,
}: {
  hasSearched: boolean;
  onFind: () => void;
  finding: boolean;
}) {
  return (
    <section aria-labelledby="nothing-heading">
      <h2
        id="nothing-heading"
        className="type-heading border-b-2 border-ink pb-3"
      >
        {hasSearched ? "No new jobs this time" : "Find your first jobs"}
      </h2>
      <p className="mt-4 text-ink-2">
        {hasSearched
          ? "Nothing new matched since the last search. Try another role, another place, or jobs up to a week old."
          : "Tailr checks LinkedIn and JobStreet and shows how well each job matches you. It runs in the background."}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button
          variant="tape"
          onClick={onFind}
          loading={finding}
          icon={<Search className="size-4" />}
        >
          {hasSearched ? "Search again" : "Find jobs now"}
        </Button>
        {hasSearched && (
          <Link
            to="/preferences"
            className="font-semibold text-chalk underline-offset-4 hover:underline"
          >
            Change search settings
          </Link>
        )}
      </div>
    </section>
  );
}
