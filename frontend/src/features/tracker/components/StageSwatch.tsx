import { cn } from "@/lib/cn";
import { inkOf, type Stage } from "../stages";

/** More than this many applications still print this many blocks; the figure says how many. */
const MOST = 5;

/**
 * A stage printed as halftone: one block per application, the screen denser the further
 * along the stage is (a light teal screen at Saved, pink with navy over it at an Offer).
 * An empty stage is an unprinted outline. Decoration: the count is always said in words.
 */
export function StageSwatch({
  stage,
  count,
  className,
}: {
  stage: Stage;
  count: number;
  className?: string;
}) {
  const blocks = Math.min(count, MOST);
  return (
    <span
      aria-hidden
      data-stage={inkOf(stage)}
      className={cn("flex flex-wrap gap-1", className)}
    >
      {blocks === 0 ? (
        <i className="block h-7 w-[3.25rem] rounded-[1px] shadow-[inset_0_0_0_1.5px_var(--ink-3)]" />
      ) : (
        Array.from({ length: blocks }, (_, index) => (
          <i
            key={index}
            className="halftone ink-speckle block h-7 w-[3.25rem]"
          />
        ))
      )}
    </span>
  );
}
