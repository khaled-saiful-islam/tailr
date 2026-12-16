import type { ReactNode } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { Application } from "../api";
import { sentOn } from "../dates";
import { nextAction, type Tone } from "../next";
import { NEXT_MOVE, type Stage } from "../stages";
import { RowMenu } from "./RowMenu";
import { SentStamp } from "./SentStamp";

const TONE: Record<Tone, string> = {
  act: "font-medium text-ink",
  due: "font-semibold text-ink",
  wait: "text-ink-2",
  good: "font-semibold text-hue-jobs-text",
  quiet: "text-ink-3",
};

export type MoveTo = (app: Application, stage: Stage) => void;

/** The next thing to do, in words; a small tape-yellow mark when it's due today. */
export function NextLine({
  app,
  className,
}: {
  app: Application;
  className?: string;
}) {
  const next = nextAction(app);
  return (
    <p
      className={cn(
        "flex min-w-0 items-start gap-2 text-[0.9375rem] leading-snug",
        TONE[next.tone],
        className,
      )}
    >
      {next.tone === "due" && (
        <span aria-hidden className="mt-1.5 size-2 shrink-0 bg-tape" />
      )}
      <span>
        <span className="sr-only">Next: </span>
        {next.text}
      </span>
    </p>
  );
}

/**
 * One application on a hairline: the job, what's next, and one button for the step
 * forward. A sent one carries its date stamp. The whole row opens the application.
 */
export function FolderRow({
  app,
  onMove,
  landed = false,
  handle,
}: {
  app: Application;
  onMove: MoveTo;
  /** Marked sent just now: its stamp lands. */
  landed?: boolean;
  /** The drag handle, on wide screens. */
  handle?: ReactNode;
}) {
  const move = NEXT_MOVE[app.stage];
  const where = [app.job.company, app.job.location].filter(Boolean).join(" · ");
  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-3.5 sm:px-2",
        handle
          ? "lg:grid-cols-[1.25rem_minmax(0,1.25fr)_minmax(0,1fr)_auto] lg:gap-x-5"
          : "lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_auto] lg:gap-x-5",
      )}
    >
      {handle}
      <div className="min-w-0">
        <Link
          to={`/applications/${app.id}`}
          className="text-[1.0625rem] font-semibold leading-snug text-ink after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-chalk"
        >
          {app.job.title}
        </Link>
        <p className="text-[0.9375rem] text-ink-2">{where}</p>
      </div>
      <NextLine app={app} className="col-start-1 lg:col-start-auto" />
      <div className="relative z-[1] col-start-2 row-span-2 row-start-1 flex flex-col items-end gap-2 lg:col-start-auto lg:row-span-1 lg:row-start-auto lg:flex-row lg:items-center lg:gap-5">
        {app.stage === "applied" && (
          <SentStamp
            iso={sentOn(app, landed)}
            landed={landed}
            aria-hidden
            className="text-[0.875rem]"
          />
        )}
        <div className="flex items-center gap-1">
          {move && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onMove(app, move.to)}
            >
              {move.label}
              <span className="sr-only">
                : {app.job.title} at {app.job.company}
              </span>
            </Button>
          )}
          <RowMenu app={app} onMove={onMove} />
        </div>
      </div>
    </div>
  );
}
