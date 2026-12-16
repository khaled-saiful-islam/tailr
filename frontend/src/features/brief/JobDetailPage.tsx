import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link, useParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useMatch, type MatchDetail } from "./api";
import { sourceLabel } from "./format";
import { Disclosure } from "./components/Disclosure";
import { FitSide } from "./components/FitSide";
import { InShort, TheyAskFor } from "./components/JobFacts";
import { MatchActions, MatchMeta } from "./components/MatchParts";

/** The ad itself, folded: most people decide from the summary above it. */
function JobAd({ detail }: { detail: MatchDetail }) {
  const source = sourceLabel(detail.job.source);
  const onSite = (
    <a
      href={detail.job.url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-semibold text-chalk hover:underline"
    >
      Open it on {source} <ArrowUpRight className="size-4" aria-hidden />
    </a>
  );
  if (!detail.description) {
    return (
      <p className="text-ink-2">
        The full ad is on {source}. {onSite}
      </p>
    );
  }
  return (
    <Disclosure title="Read the full job ad" large>
      <div className="max-w-[46rem] whitespace-pre-line text-[0.9375rem] leading-relaxed text-ink">
        {detail.description}
      </div>
      <p className="mt-5">{onSite}</p>
    </Disclosure>
  );
}

export function JobDetailPage() {
  const { matchId = "" } = useParams();
  const query = useMatch(matchId);

  if (query.isPending) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Spinner className="size-7 text-ink-3" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="mx-auto max-w-[40rem] px-5 py-16">
        <p role="alert" className="text-ink-2">
          {query.error.message}
        </p>
        <Button asChild variant="secondary" className="mt-6">
          <Link to="/jobs">Back to jobs</Link>
        </Button>
      </div>
    );
  }
  const match = query.data;

  return (
    <div className="mx-auto w-full max-w-[80rem] px-5 pb-16 pt-8 sm:px-8 lg:px-10 xl:px-16 lg:pt-12">
      <Link
        to="/jobs"
        className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-ink-2 hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Jobs
      </Link>

      {/* Phones: header, then the match and the next step, then the details. */}
      <div className="mt-6 grid gap-x-12 lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
        <header className="min-w-0 lg:col-span-8">
          <h1 className="type-title">{match.job.title}</h1>
          <p className="mt-3 text-[1.1875rem] font-semibold">
            {match.job.company}
          </p>
          <MatchMeta match={match} className="mt-1" />
          {match.job.applicants && (
            <p className="mt-1 text-[0.875rem] text-ink-3">
              {match.job.applicants}
            </p>
          )}
          <MatchActions match={match} className="mt-4" />
        </header>

        <aside className="mt-8 border-y border-line py-6 lg:col-span-4 lg:col-start-9 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:border-y-0 lg:border-l lg:py-0 lg:pl-10">
          <FitSide detail={match} />
        </aside>

        <div className="mt-10 flex min-w-0 flex-col gap-10 lg:col-span-8">
          {match.insights && <InShort insights={match.insights} />}
          {match.requirements.length > 0 && (
            <TheyAskFor requirements={match.requirements} />
          )}
          <JobAd detail={match} />
        </div>
      </div>
    </div>
  );
}
