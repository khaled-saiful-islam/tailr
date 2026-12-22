import type { CSSProperties } from "react";
import { Link } from "react-router";
import { FitTape } from "@/components/ui/FitTape";
import { fitLabel, fitLevel } from "@/components/ui/fit";
import type { Match } from "@/features/brief/api";
import { ShortAdMark } from "@/features/brief/components/marks";
import { cn } from "@/lib/cn";
import { HomeSection, RowsLoading, SectionError } from "./HomeSection";
import { jobMeta } from "./status";

const SHOWN = 3;

/** A "New" sticker: pink, slapped on slightly crooked. */
function NewTag() {
  return (
    <span className="relative isolate inline-block -rotate-3 px-[9px] pb-0.5 pt-px text-[0.78125rem] font-bold leading-[1.3] text-on-pink before:absolute before:inset-0 before:-z-10 before:rounded-full before:bg-pink before:[filter:url(#speckle)]">
      New
    </span>
  );
}

function MatchItem({ match }: { match: Match }) {
  const { job, score } = match;
  return (
    <li className="rule-dots grid grid-rows-[auto_1fr_auto] pb-[18px] pt-4">
      <h3 className="text-[1.0625rem] font-semibold leading-[1.3]">
        <Link to={`/jobs/${match.id}`} className="no-underline hover:underline">
          {job.title}
        </Link>
      </h3>
      <div>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[0.9375rem] font-medium">
          {job.company}
          {match.status === "new" && <NewTag />}
          {job.short_ad && <ShortAdMark />}
        </p>
        <p className="text-[0.875rem] text-ink-3">{jobMeta(job)}</p>
      </div>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-2.5 gap-y-2">
        <span
          aria-hidden
          className="pb-0.5 text-[0.84375rem] font-semibold text-ink-2"
        >
          {fitLabel[fitLevel(score)]}
        </span>
        <span
          aria-hidden
          className="type-figure text-[2.625rem] leading-[0.78] text-ink"
        >
          {score}
          <small className="ml-px text-[0.55em]">%</small>
        </span>
        <FitTape score={score} size="row" className="col-span-full" />
      </div>
    </li>
  );
}

/** Where a job's match lands, and the line marking the person's minimum. */
function MinimumTape({ minFit }: { minFit: number | null }) {
  const ticks: CSSProperties = {
    background: [
      "repeating-linear-gradient(90deg, var(--teal) 0 1.75px, transparent 1.75px 10%) 0 0 / 100% 72% no-repeat",
      "repeating-linear-gradient(90deg, transparent 0 5%, var(--teal) 5% calc(5% + 1.25px), transparent calc(5% + 1.25px) 10%) 0 0 / 100% 42% no-repeat",
    ].join(", "),
  };
  const at = { left: `${minFit ?? 0}%` };
  const shift =
    minFit === null || minFit > 72
      ? "-translate-x-full"
      : minFit < 28
        ? ""
        : "-translate-x-1/2";
  return (
    <div>
      <div
        role="img"
        aria-label={
          minFit === null
            ? "A tape from 0 to 100% match"
            : `Your minimum match is ${minFit}%`
        }
        className="relative my-4 h-4 border-y-[1.75px] border-teal"
        style={ticks}
      >
        {minFit !== null && (
          <span
            className="absolute -inset-y-[9px] -ml-px w-[2.5px] bg-ink"
            style={at}
          />
        )}
      </div>
      <div
        aria-hidden
        className="relative h-[18px] text-[0.78125rem] text-ink-3"
      >
        <span className="absolute left-0">0%</span>
        {minFit !== null && (
          <span
            className={cn(
              "absolute whitespace-nowrap font-semibold text-ink",
              shift,
            )}
            style={at}
          >
            Your minimum: {minFit}%
          </span>
        )}
        <span className="absolute right-0">100%</span>
      </div>
    </div>
  );
}

/** Before there are jobs: when they come, and how a match is measured. */
function FirstMatches({
  title,
  minFit,
}: {
  title: string;
  minFit: number | null;
}) {
  return (
    <div className="panel-teal mt-3.5 grid gap-2 px-6 py-[22px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-center lg:gap-9">
      <div>
        <p className="text-[1.125rem] font-semibold leading-[1.3]">{title}</p>
        <p className="mt-1.5 text-[0.90625rem] leading-[1.45] text-ink-2">
          Each job gets a % match from your skills, job title, experience,
          location and pay. Jobs above your minimum count as good matches.
        </p>
      </div>
      <MinimumTape minFit={minFit} />
    </div>
  );
}

/**
 * The best jobs still open, three across, each measured by the printed tape and linked to
 * its page. Before there are any, when they'll come and how they're measured.
 */
export function NewMatches({
  jobs,
  pending,
  failed,
  onRetry,
  emptyTitle,
  minFit,
  className,
}: {
  jobs: Match[];
  pending: boolean;
  failed: boolean;
  onRetry: () => void;
  emptyTitle: string;
  minFit: number | null;
  className?: string;
}) {
  const top = jobs.slice(0, SHOWN);
  return (
    <HomeSection
      id="matches-heading"
      title="New matches"
      more={top.length > 0 ? { to: "/jobs", label: "All jobs" } : undefined}
      className={className}
    >
      {pending ? (
        <RowsLoading />
      ) : failed ? (
        <SectionError what="your jobs" onRetry={onRetry} />
      ) : top.length === 0 ? (
        <FirstMatches title={emptyTitle} minFit={minFit} />
      ) : (
        <>
          <ul className="grid grid-cols-1 md:grid-cols-3 md:gap-x-7 lg:gap-x-9">
            {top.map((match) => (
              <MatchItem key={match.id} match={match} />
            ))}
          </ul>
          <p className="mt-3 text-[0.84375rem] text-ink-3">
            Match is based on your skills, job title, experience, location and
            pay.
          </p>
        </>
      )}
    </HomeSection>
  );
}
