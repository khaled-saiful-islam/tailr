import { RefreshCw } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { AddJobDialog } from "@/features/kits/components/AddJobDialog";
import type { Brief } from "../api";
import type { Headline } from "../format";
import { useFindNow } from "../useFindNow";
import { SearchBanner } from "./BriefProgress";
import { FactHeadline } from "./marks";

/** The one next step: add a CV, set up the search, or search now (and add a job by link). */
function NextStep({
  profileReady,
  searchReady,
  searching,
}: {
  profileReady: boolean;
  searchReady: boolean;
  searching: boolean;
}) {
  const { find, starting } = useFindNow();
  if (!profileReady)
    return (
      <Button asChild>
        <Link to="/profile">Add my CV</Link>
      </Button>
    );
  if (!searchReady)
    return (
      <Button asChild>
        <Link to="/preferences">Set up your search</Link>
      </Button>
    );
  return (
    <>
      <Button
        icon={
          <RefreshCw className={cn("size-4", searching && "animate-spin")} />
        }
        onClick={find}
        loading={starting}
        disabled={searching}
      >
        {searching ? "Searching" : "Find new jobs now"}
      </Button>
      <AddJobDialog />
    </>
  );
}

/**
 * The Jobs page's head: one fact in the title type with its key words on the pink
 * highlighter, a line of context, the next step, and the search's progress while it runs.
 */
export function JobsHeader({
  loading,
  headline,
  lede,
  profileReady,
  searchReady,
  brief,
}: {
  loading: boolean;
  headline: Headline;
  lede: string;
  profileReady: boolean;
  searchReady: boolean;
  brief: Brief | null | undefined;
}) {
  const searching = brief?.status === "building";
  return (
    <header className="min-w-0 lg:col-start-1 lg:row-start-1">
      {loading ? (
        <h1 className="type-title">Jobs</h1>
      ) : (
        <>
          <FactHeadline headline={headline} />
          <p className="mt-4 max-w-[46rem] text-[1.1875rem] leading-[1.45] text-ink-2">
            {lede}
          </p>
        </>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
        {loading ? null : (
          <NextStep
            profileReady={profileReady}
            searchReady={searchReady}
            searching={searching}
          />
        )}
      </div>
      {searching && brief && (
        <div className="mt-8 max-w-[52rem]">
          <SearchBanner brief={brief} />
        </div>
      )}
    </header>
  );
}
