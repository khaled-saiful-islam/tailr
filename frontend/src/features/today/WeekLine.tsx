import { useState } from "react";
import { useMomentum } from "@/features/momentum/api";
import { GoalDialog } from "@/features/momentum/components/GoalDialog";
import { cn } from "@/lib/cn";

/**
 * This week in one line: applications sent against the weekly goal, one tab slot per
 * application aimed for, and the days-in-a-row count. The goal changes from here.
 */
export function WeekLine({ className }: { className?: string }) {
  const momentum = useMomentum();
  const [editing, setEditing] = useState(false);
  if (!momentum.data) return null;
  const { target, done } = momentum.data.goal;
  const streak = momentum.data.streak.current;
  const slots = Math.max(target, done);
  return (
    <section
      aria-label="This week"
      className={cn(
        "flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.9375rem] text-ink-2",
        className,
      )}
    >
      <span className="font-bold text-ink">This week</span>
      <span>
        <span className="type-figure text-ink">{done}</span> of {target}{" "}
        {target === 1 ? "application" : "applications"} sent
      </span>
      <span className="flex gap-1.5" aria-hidden>
        {Array.from({ length: slots }, (_, index) => (
          <span
            key={index}
            className={cn(
              "h-2.5 w-6 rounded-[3px]",
              index < done ? "bg-hue-apps" : "bg-surface-3",
            )}
          />
        ))}
      </span>
      {streak > 1 && <span>{streak} days in a row</span>}
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="font-semibold text-chalk underline-offset-4 hover:underline"
      >
        Change goal
      </button>
      <GoalDialog open={editing} onOpenChange={setEditing} current={target} />
    </section>
  );
}
