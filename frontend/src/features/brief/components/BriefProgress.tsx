import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { JOB_SITES } from "@/lib/jobSites";
import type { Brief } from "../api";

const STAGES = [
  { key: "searching", label: `Searching ${JOB_SITES}` },
  { key: "reading", label: "Reading each job ad" },
  { key: "measuring", label: "Comparing each job with your profile" },
  { key: "reviewing", label: "Explaining the best matches" },
] as const;

function detail(stage: string, stats: Record<string, unknown>): string | null {
  const n = (key: string) =>
    typeof stats[key] === "number" ? (stats[key] as number) : null;
  if (stage === "reading" && n("found") !== null)
    return `${n("found")} found, ${n("new") ?? 0} new to you`;
  if (stage === "measuring" && n("read") !== null)
    return `${n("read")} jobs read`;
  if (stage === "reviewing" && n("candidates") !== null)
    return `${n("candidates")} close matches`;
  return null;
}

/**
 * The four steps as printed boxes: done ones on a teal plate with a tick, the one
 * running on the pink plate, the rest left blank.
 */
function Steps({ current }: { current: number }) {
  return (
    <ol aria-hidden className="flex shrink-0 gap-1.5 pt-0.5">
      {STAGES.map((stage, index) => (
        <li
          key={stage.key}
          className={cn(
            "relative isolate grid size-6 place-items-center rounded-[2px]",
            index > current && "shadow-[inset_0_0_0_1.5px_var(--ink-3)]",
            index <= current &&
              "before:absolute before:inset-0 before:-z-10 before:rounded-[2px] before:-rotate-[5deg] before:[filter:url(#speckle)]",
            index < current && "text-on-deep before:bg-teal-deep",
            index === current && "before:bg-pink",
          )}
        >
          {index < current && <Check className="size-3.5" strokeWidth={3} />}
        </li>
      ))}
    </ol>
  );
}

/**
 * A pale teal slip while Tailr searches for jobs. The search runs on the server, so the
 * page stays usable; new jobs appear when it's done.
 */
export function SearchBanner({ brief }: { brief: Brief }) {
  const current = Math.max(
    0,
    STAGES.findIndex((s) => s.key === brief.stage),
  );
  const stage = STAGES[current]!;
  const note = detail(stage.key, brief.stats);
  return (
    <section
      aria-live="polite"
      aria-label="Search in progress"
      className="panel-teal flex flex-wrap gap-x-5 gap-y-3 px-5 py-4"
    >
      <Steps current={current} />
      <div className="min-w-[min(100%,16rem)] flex-1">
        <p className="font-semibold">Searching {JOB_SITES} for new jobs.</p>
        <p className="mt-0.5 text-[0.9375rem] text-ink-2">
          It takes a minute or two, and you can keep using Tailr meanwhile.
        </p>
        <p className="mt-1.5 text-[0.875rem] text-ink-2">
          Step {current + 1} of {STAGES.length}: {stage.label}
          {note ? ` (${note})` : ""}.
        </p>
      </div>
    </section>
  );
}
