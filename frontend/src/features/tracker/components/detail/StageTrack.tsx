import { Check, ChevronDown } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Application } from "../../api";
import {
  inkOf,
  isStage,
  PATH,
  STAGE_LABEL,
  STAGES,
  step,
  type Stage,
} from "../../stages";
import { menuItem, menuSheet } from "../RowMenu";

/** How far it got: its stage, or for a closed one, Applied if it was sent and Saved if not. */
function reached(app: Application): number {
  if (app.stage !== "rejected") return step(app.stage);
  return app.applied_at ? step("applied") : step("saved");
}

/** A quiet way to move it by hand, to any stage. */
function ChangeStage({
  app,
  onMove,
}: {
  app: Application;
  onMove: (stage: Stage) => void;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="inline-flex min-h-10 items-center gap-1.5 rounded-[3px] px-3 text-[0.9375rem] font-semibold text-ink-2 transition-colors hover:bg-teal-tint hover:text-ink data-[state=open]:bg-teal-tint data-[state=open]:text-ink">
        Change stage
        <ChevronDown className="size-4" aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className={menuSheet}>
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
                className={menuItem}
              >
                <i
                  aria-hidden
                  data-stage={inkOf(stage)}
                  className="halftone block h-4 w-6 shrink-0"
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
  );
}

/**
 * The path, printed: five blocks from Saved to Offer, each stage reached printed in its
 * own halftone (denser the further along), the ones ahead left as unprinted outlines.
 * A closed application prints in grey up to where it got.
 */
export function StageTrack({
  app,
  onMove,
  stamp,
}: {
  app: Application;
  onMove: (stage: Stage) => void;
  /** The application's stamp, pressed beside the path. */
  stamp?: ReactNode;
}) {
  const closed = app.stage === "rejected";
  const here = reached(app);
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
      <p className="sr-only">
        Stage: {STAGE_LABEL[app.stage]}
        {closed ? "" : `, step ${here + 1} of ${PATH.length}`}.
      </p>
      <ol
        aria-hidden
        className="grid min-w-[min(100%,20rem)] max-w-[40rem] flex-1 grid-cols-5 gap-1.5"
      >
        {PATH.map((stage, index) => {
          const printed = index <= here;
          const current = !closed && index === here;
          return (
            <li key={stage} className="flex min-w-0 flex-col gap-1.5">
              <i
                data-stage={closed ? "closed" : inkOf(stage)}
                className={cn(
                  "block h-8 sm:h-9",
                  printed
                    ? "halftone ink-speckle"
                    : "rounded-[1px] shadow-[inset_0_0_0_1.5px_var(--line-strong)]",
                  current && "outline-2 outline-offset-2 outline-ink",
                )}
              />
              <span
                className={cn(
                  "text-[0.75rem] leading-tight [overflow-wrap:anywhere] sm:text-[0.8125rem]",
                  current ? "font-bold text-ink" : "text-ink-2",
                )}
              >
                {STAGE_LABEL[stage]}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {stamp}
        {closed && (
          <span data-stage="closed" className="index-tab type-tab">
            {STAGE_LABEL.rejected}
          </span>
        )}
        <ChangeStage app={app} onMove={onMove} />
      </div>
    </div>
  );
}
