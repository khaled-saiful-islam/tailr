import { cn } from "@/lib/cn";
import type { Stage } from "../stages";

/** "Not successful" prints in the grey "closed" ink (see [data-stage] in inks.css). */
const inkFor = (stage: Stage) => (stage === "rejected" ? "closed" : stage);

/**
 * A stage printed as halftone blocks, one per application: the further along the stage,
 * the denser the screen (light teal at Saved, solid-looking teal at Applied, the pink plate
 * at Interview, pink with a navy overprint at Offer). Up to `max` blocks share the track;
 * an empty stage is an unprinted outline. Decoration: pair it with the count in words.
 */
export function StageHalftone({
  stage,
  count,
  max = 4,
  className,
}: {
  stage: Stage;
  count: number;
  max?: number;
  className?: string;
}) {
  const blocks = Math.min(Math.max(count, 0), max);
  return (
    <span
      aria-hidden
      data-stage={inkFor(stage)}
      className={cn("flex h-7 gap-1", className)}
    >
      {blocks === 0 ? (
        <i className="block h-full w-[52px] rounded-[1px] shadow-[inset_0_0_0_1.5px_var(--ink-3)]" />
      ) : (
        Array.from({ length: blocks }, (_, index) => (
          <i
            key={index}
            className="halftone ink-speckle block h-full min-w-0 flex-[0_1_52px]"
          />
        ))
      )}
    </span>
  );
}
