import { ArrowLeft, ArrowUpRight, Check, ChevronDown } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { Link } from "react-router";
import { fitLabel, fitLevel } from "@/components/ui/fit";
import { payLabel, WORK_MODE } from "@/features/brief/format";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import type { Application } from "../../api";
import { dayLabel, sentOn } from "../../dates";
import { isStage, STAGE_LABEL, STAGES, step, type Stage } from "../../stages";
import { SentStamp } from "../SentStamp";

const FIT_TEXT = {
  strong: "text-fit-strong",
  good: "text-fit-good",
  stretch: "text-fit-stretch",
  low: "text-ink-2",
} as const;

const item =
  "flex cursor-pointer items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-[0.875rem] outline-none data-[highlighted]:bg-surface-2";

const linkClass =
  "inline-flex items-center gap-1 font-semibold text-chalk underline-offset-4 hover:underline";

/** "full_time" → "Full time". */
function plain(value: string | null | undefined): string | null {
  if (!value) return null;
  const words = value.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const tabOf = (stage: Stage) => (stage === "rejected" ? "closed" : stage);

/** Where it stands, as its index tab, and a quiet way to move it by hand. */
function StageControl({
  app,
  onMove,
}: {
  app: Application;
  onMove: (stage: Stage) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span data-stage={tabOf(app.stage)} className="index-tab type-tab">
        <span className="sr-only">Stage: </span>
        {STAGE_LABEL[app.stage]}
      </span>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger className="inline-flex h-8 items-center gap-1 rounded-control px-2 text-[0.875rem] font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-chalk data-[state=open]:bg-surface-2">
          Change
          <span className="sr-only"> stage</span>
          <ChevronDown className="size-3.5" aria-hidden />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            className="z-50 w-56 animate-pop rounded-panel border border-line bg-surface p-1.5 text-ink shadow-sheet"
          >
            <DropdownMenu.RadioGroup
              value={app.stage}
              onValueChange={(value) =>
                isStage(value) && value !== app.stage && onMove(value)
              }
            >
              {STAGES.map((stage) => (
                <DropdownMenu.RadioItem
                  key={stage}
                  value={stage}
                  className={item}
                >
                  <span
                    aria-hidden
                    data-stage={tabOf(stage)}
                    className="size-2.5 rounded-[2px] bg-[var(--tab)]"
                  />
                  {STAGE_LABEL[stage]}
                  <DropdownMenu.ItemIndicator className="ml-auto">
                    <Check className="size-4" aria-hidden />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}

/**
 * Back to the folder and the stage tab, then the job: title, company, match, where to
 * read more. Once it's sent, the date stamp sits beside the title.
 */
export function JobHeader({
  app,
  onMove,
  landed,
}: {
  app: Application;
  onMove: (stage: Stage) => void;
  /** Marked sent just now, on this page: the stamp lands. */
  landed: boolean;
}) {
  const where = [app.job.company, app.job.location].filter(Boolean).join(", ");
  const sent = Boolean(app.applied_at) || step(app.stage) >= step("applied");
  return (
    <header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/applications"
          className="inline-flex items-center gap-1.5 text-[0.9375rem] font-medium text-ink-2 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden /> Applications
        </Link>
        <StageControl app={app} onMove={onMove} />
      </div>
      <div className="mt-8 flex flex-wrap items-start justify-between gap-x-12 gap-y-5">
        <div className="min-w-0 max-w-[52rem]">
          <h1 className="type-title">{app.job.title}</h1>
          <p className="mt-2 text-[1.0625rem] text-ink-2">{where}</p>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-6 gap-y-2 text-[0.9375rem]">
            {app.score !== null && (
              <span>
                <span
                  className={cn(
                    "type-figure text-[1.25rem]",
                    FIT_TEXT[fitLevel(app.score)],
                  )}
                >
                  {app.score}%
                </span>{" "}
                <span className="text-ink-2">
                  {fitLabel[fitLevel(app.score)]}
                </span>
              </span>
            )}
            <a
              href={app.job.url}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              Job ad <ArrowUpRight className="size-4" aria-hidden />
              <span className="sr-only">(opens the job site)</span>
            </a>
            {app.match_id && (
              <Link to={`/jobs/${app.match_id}`} className={linkClass}>
                Job details
              </Link>
            )}
          </p>
        </div>
        {sent && (
          <SentStamp
            iso={sentOn(app, landed)}
            landed={landed}
            className="mr-2 mt-3 text-[1.375rem]"
          />
        )}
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
    <section aria-labelledby="about-job">
      <h2
        id="about-job"
        className="border-b-2 border-ink pb-2 text-[1.0625rem] font-bold"
      >
        About the job
      </h2>
      <dl className="flex flex-col">
        {facts.map((fact) => (
          <div
            key={fact.label}
            className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 text-[0.9375rem]"
          >
            <dt className="shrink-0 text-ink-3">{fact.label}</dt>
            <dd className="min-w-0 text-right">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
