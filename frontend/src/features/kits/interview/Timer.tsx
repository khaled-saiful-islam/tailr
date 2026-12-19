/** A two-minute answer timer: most spoken answers should land inside it. */
import { Pause, Play, RotateCcw, Timer as TimerIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import type { TimerState } from "./useTimer";

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function Timer({ timer }: { timer: TimerState }) {
  const done = timer.left === 0;
  const Icon = timer.running ? Pause : done ? RotateCcw : Play;
  return (
    <div className="flex items-center gap-2">
      <span
        className={cn(
          "inline-flex min-h-9 items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-[0.875rem] font-semibold tabular-nums",
          done
            ? "bg-pink text-on-pink"
            : timer.left <= 20 && timer.running
              ? "bg-pink-tint text-pink-deep"
              : "bg-teal-tint text-ink",
        )}
      >
        <TimerIcon className="size-3.5" aria-hidden />
        <span aria-live={done ? "assertive" : "off"}>
          {done ? "Time's up" : clock(timer.left)}
        </span>
      </span>
      <button
        type="button"
        onClick={timer.toggle}
        aria-keyshortcuts="T"
        aria-label={
          timer.running
            ? "Pause the timer"
            : done
              ? "Restart the timer"
              : "Start a two-minute timer"
        }
        className="grid size-10 place-items-center rounded-full text-ink-2 shadow-[inset_0_0_0_1.5px_var(--ink-3)] transition-colors hover:bg-teal-tint hover:text-ink"
      >
        <Icon className="size-4" aria-hidden />
      </button>
    </div>
  );
}
