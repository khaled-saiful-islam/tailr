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
import { InkSticker } from "./Sticker";

const TONE: Record<Tone, string> = {
  act: "font-medium text-ink",
  due: "font-semibold text-ink",
  wait: "text-ink-2",
  good: "font-semibold text-over",
  quiet: "text-ink-3",
};

export type MoveTo = (app: Application, stage: Stage) => void;

/** The next thing to do, in words; a pink ink dot when it's due today. */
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
        <span
          aria-hidden
          className="ink-speckle mt-[0.3125rem] size-2.5 shrink-0 rounded-full bg-pink"
        />
      )}
      <span>
        <span className="sr-only">Next: </span>
        {next.text}
      </span>
    </p>
  );
}

/** A written application waiting to be sent: the one state worth a sticker. */
function isReady(app: Application): boolean {
  return (
    (app.stage === "saved" || app.stage === "preparing") &&
    app.kit_status === "ready"
  );
}

/*
 * Phones stack the job, what's next and the actions, with the menu beside the title.
 * From 640px the actions sit on the right; from 1280px, with the drag handle, everything
 * shares one line, the actions in a fixed column so the rows line up.
 */
const layout = cn(
  "grid items-start gap-x-4 gap-y-1.5 py-4 sm:px-2",
  "grid-cols-[minmax(0,1fr)_auto] [grid-template-areas:'main_menu'_'next_next'_'act_act']",
  "sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:[grid-template-areas:'main_act_menu'_'next_act_menu']",
);
const withHandle = cn(
  "lg:grid-cols-[1.25rem_minmax(0,1fr)_auto_auto] lg:[grid-template-areas:'grip_main_act_menu'_'grip_next_act_menu']",
  "xl:grid-cols-[1.25rem_minmax(0,1.15fr)_minmax(0,1fr)_17.5rem_auto] xl:items-center xl:gap-x-6 xl:[grid-template-areas:'grip_main_next_act_menu']",
);

/**
 * One application on a dotted rule: the job, what's next, and one button for the step
 * forward. A sent one carries its date stamp, a ready one its sticker. The whole row
 * opens the application.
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
  const where = [app.job.company, app.job.location].filter(Boolean).join(", ");
  return (
    <div className={cn(layout, handle && withHandle)}>
      {handle && <div className="[grid-area:grip]">{handle}</div>}
      <div className="min-w-0 [grid-area:main]">
        <Link
          to={`/applications/${app.id}`}
          className="text-[1.0625rem] font-semibold leading-snug text-ink decoration-pink decoration-2 underline-offset-[0.2em] after:absolute after:inset-0 after:rounded-[2px] hover:underline focus-visible:outline-none focus-visible:after:outline-[3px] focus-visible:after:-outline-offset-[3px] focus-visible:after:outline-focus"
        >
          {app.job.title}
        </Link>
        <p className="text-[0.9375rem] text-ink-2">{where}</p>
      </div>
      <NextLine app={app} className="[grid-area:next]" />
      {(move || app.stage === "applied" || isReady(app)) && (
        <div className="relative z-[1] flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 [grid-area:act] sm:flex-col sm:items-end sm:self-center sm:pt-0 xl:flex-row xl:items-center xl:justify-end">
          {app.stage === "applied" && (
            <SentStamp
              iso={sentOn(app, landed)}
              landed={landed}
              aria-hidden
              className="text-[0.9375rem]"
            />
          )}
          {isReady(app) && <InkSticker>Ready to send</InkSticker>}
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
        </div>
      )}
      <div className="relative z-[1] -mr-2 -mt-2 [grid-area:menu] sm:mr-0 sm:mt-0 sm:self-center">
        <RowMenu app={app} onMove={onMove} />
      </div>
    </div>
  );
}
