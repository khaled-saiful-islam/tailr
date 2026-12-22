import { ArrowLeft, ArrowUpRight, Users } from "lucide-react";
import { Link, useParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useRadar } from "@/features/radar/api";
import { useMatch, type MatchDetail } from "./api";
import { sourceLabel } from "./format";
import { Disclosure } from "./components/Disclosure";
import { FitSide } from "./components/FitSide";
import { InShort, TheyAskFor } from "./components/JobFacts";
import { MatchActions, MatchMeta } from "./components/MatchParts";
import { WhyThisMatch } from "./components/WhyThisMatch";

/** The ad itself, folded: most people decide from the summary above it. */
function JobAd({ detail }: { detail: MatchDetail }) {
  const source = sourceLabel(detail.job.source);
  const onSite = (
    <a
      href={detail.job.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
    >
      Open it on {source} <ArrowUpRight className="size-4" aria-hidden />
    </a>
  );
  if (!detail.description) {
    return (
      <p className="rule-dots-top pt-4 text-ink-2">
        The full ad is on {source}. {onSite}
      </p>
    );
  }
  return (
    <Disclosure
      title={
        detail.job.short_ad
          ? "Read the start of the ad"
          : "Read the full job ad"
      }
      large
    >
      <div className="max-w-[46rem] whitespace-pre-line text-[0.9375rem] leading-relaxed text-ink">
        {detail.description}
      </div>
      <p className="mt-5">{onSite}</p>
    </Disclosure>
  );
}

function BackToJobs() {
  return (
    <Link
      to="/jobs"
      className="inline-flex min-h-10 items-center gap-1.5 text-[0.9375rem] font-semibold text-ink-2 no-underline hover:text-ink hover:underline"
    >
      <ArrowLeft className="size-4" aria-hidden /> Jobs
    </Link>
  );
}

/**
 * One job: what it is and who's hiring, the match printed large beside it with the one
 * next step, then how well you match part by part, what they ask for, and the ad.
 */
export function JobDetailPage() {
  const { matchId = "" } = useParams();
  const query = useMatch(matchId);
  const radar = useRadar();
  const bar = radar.data?.settings.min_fit ?? 60;

  if (query.isPending) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Spinner className="size-7 text-ink-3" label="Loading the job" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="page-wrap pb-16 pt-6 lg:pt-8">
        <BackToJobs />
        <div className="rule-top mt-6 max-w-[40rem]">
          <h1 className="type-heading">We couldn't open this job</h1>
          <p role="alert" className="mt-3 text-ink-2">
            {query.error.message}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => void query.refetch()}>Try again</Button>
            <Button asChild variant="secondary">
              <Link to="/jobs">Back to jobs</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }
  const match = query.data;

  return (
    <div className="page-wrap pb-16 pt-6 lg:pt-8">
      <BackToJobs />
      {/* Phones: the job, then the match and the next step, then the details. */}
      <div className="mt-4 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_21rem] xl:grid-cols-[minmax(0,1fr)_23rem]">
        <header className="min-w-0 lg:col-start-1 lg:row-start-1">
          <h1 className="type-title max-w-[22ch]">{match.job.title}</h1>
          <p className="mt-4 text-[1.25rem] font-semibold">
            {match.job.company}
          </p>
          <MatchMeta match={match} className="mt-2" />
          {match.job.applicants && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[0.9375rem] text-ink-2">
              <Users className="size-4 text-teal-deep" aria-hidden />
              {match.job.applicants}
            </p>
          )}
          <MatchActions match={match} className="mt-4" />
        </header>

        <aside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <FitSide detail={match} bar={bar} />
        </aside>

        <div className="flex min-w-0 flex-col gap-14 lg:col-start-1 lg:row-start-2">
          {match.insights && <InShort insights={match.insights} />}
          <WhyThisMatch detail={match} />
          {match.requirements.length > 0 && (
            <TheyAskFor requirements={match.requirements} />
          )}
          <JobAd detail={match} />
        </div>
      </div>
    </div>
  );
}
