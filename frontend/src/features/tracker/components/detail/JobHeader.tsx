import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link } from "react-router";
import { FitTape } from "@/components/ui/FitTape";
import { payLabel, WORK_MODE } from "@/features/brief/format";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import type { Application } from "../../api";
import { dayLabel, sentOn } from "../../dates";
import { step, type Stage } from "../../stages";
import { RubberStamp } from "../SentStamp";
import { StageTrack } from "./StageTrack";

/** An ink link: black words over a pink underline that turns teal on hover. */
export const inkLink =
  "inline-flex min-h-10 items-center gap-1 font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal";

/** "full_time" → "Full time". */
function plain(value: string | null | undefined): string | null {
  if (!value) return null;
  const words = value.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** An offer is pressed on the pink pad; anything sent carries its teal date stamp. */
function HeaderStamp({ app, landed }: { app: Application; landed: boolean }) {
  if (app.stage === "offer")
    return (
      <RubberStamp
        word="Offer"
        iso={app.stage_changed_at}
        pink
        className="[&_b]:text-[1.5rem]"
      />
    );
  const sent = Boolean(app.applied_at) || step(app.stage) >= step("applied");
  if (!sent) return null;
  return (
    <RubberStamp
      word="Sent"
      iso={sentOn(app, landed)}
      landed={landed}
      className="[&_b]:text-[1.5rem]"
    />
  );
}

/** Back to the board. */
export function BackToBoard() {
  return (
    <Link
      to="/applications"
      className="-ml-1 inline-flex min-h-10 items-center gap-1.5 rounded-[3px] px-1 text-[0.9375rem] font-semibold text-ink-2 hover:text-ink"
    >
      <ArrowLeft className="size-4" aria-hidden /> Applications
    </Link>
  );
}

/**
 * The job: title, company, match and where to read more. Under it the path, printed:
 * how far along it is, with its stamp pressed beside the path once it's sent.
 */
export function JobHeader({
  app,
  onMove,
  landed,
  className,
}: {
  app: Application;
  onMove: (stage: Stage) => void;
  /** Marked sent just now, on this page: the stamp lands. */
  landed: boolean;
  className?: string;
}) {
  const where = [app.job.company, app.job.location].filter(Boolean).join(", ");
  return (
    <header className={cn("min-w-0", className)}>
      <h1 className="type-title max-w-[54rem]">{app.job.title}</h1>
      <p className="mt-3 text-[1.0625rem] text-ink-2 sm:text-[1.125rem]">
        {where}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.9375rem]">
        {app.score !== null && (
          <FitTape score={app.score} size="md" showLabel />
        )}
        <a
          href={app.job.url}
          target="_blank"
          rel="noopener noreferrer"
          className={inkLink}
        >
          Job ad <ArrowUpRight className="size-4" aria-hidden />
          <span className="sr-only">(opens the job site)</span>
        </a>
        {app.match_id && (
          <Link to={`/jobs/${app.match_id}`} className={inkLink}>
            Job details
          </Link>
        )}
      </div>
      <div className="mt-8">
        <StageTrack
          app={app}
          onMove={onMove}
          stamp={<HeaderStamp app={app} landed={landed} />}
        />
      </div>
    </header>
  );
}

/** The facts that don't change: pay, place, type, and when things happened. */
export function AboutJob({ app }: { app: Application }) {
  const { job } = app;
  const facts = [
    {
      label: "Where",
      value: [job.location, job.work_mode && WORK_MODE[job.work_mode]]
        .filter(Boolean)
        .join(", "),
    },
    { label: "Pay", value: payLabel(job) },
    { label: "Type", value: plain(job.employment_type) },
    {
      label: "Posted",
      value: job.posted_at ? relativeTime(job.posted_at) : job.posted_text,
    },
    { label: "Saved", value: relativeTime(app.created_at) },
    {
      label: "Applied",
      value: app.applied_at ? dayLabel(app.applied_at) : null,
    },
  ].filter((fact): fact is { label: string; value: string } =>
    Boolean(fact.value),
  );
  return (
    <section aria-labelledby="about-job" className="panel-teal p-5 sm:p-6">
      <h2 id="about-job" className="type-heading text-[1.5rem]">
        About the job
      </h2>
      <dl className="mt-3 flex flex-col">
        {facts.map((fact) => (
          <div
            key={fact.label}
            className="rule-dots flex items-baseline justify-between gap-4 py-2.5 text-[0.9375rem] last:bg-none"
          >
            <dt className="shrink-0 text-ink-2">{fact.label}</dt>
            <dd className="min-w-0 text-right">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
