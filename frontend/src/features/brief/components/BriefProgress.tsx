import { Spinner } from "@/components/ui/Spinner";
import type { Brief } from "../api";

const STAGES = [
  { key: "searching", label: "Searching LinkedIn and JobStreet" },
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

function Bar({ current }: { current: number }) {
  return (
    <div
      aria-hidden
      className="relative h-1 overflow-hidden rounded-full bg-surface-3"
    >
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-tape"
        style={{
          width: `${Math.max(8, ((current + 0.5) / STAGES.length) * 100)}%`,
        }}
      />
    </div>
  );
}

/**
 * A slim line while Tailr searches for jobs, on hairlines rather than in a box. The search
 * runs on the server, so the page stays usable; new jobs appear when it's done.
 */
export function SearchBanner({ brief }: { brief: Brief }) {
  const current = Math.max(
    0,
    STAGES.findIndex((s) => s.key === brief.stage),
  );
  const stage = STAGES[current]!;
  const note = detail(stage.key, brief.stats);
  return (
    <section aria-live="polite" className="border-y border-line py-4">
      <div className="flex gap-3">
        <span aria-hidden className="mt-0.5 shrink-0">
          <Spinner className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            Searching LinkedIn and JobStreet for new jobs.
          </p>
          <p className="mt-0.5 text-[0.9375rem] text-ink-2">
            It takes a minute or two, and you can keep using Tailr meanwhile.
          </p>
          <p className="mt-1.5 text-[0.875rem] text-ink-3">
            Step {current + 1} of {STAGES.length}: {stage.label}
            {note ? ` (${note})` : ""}.
          </p>
        </div>
      </div>
      <div className="mt-3">
        <Bar current={current} />
      </div>
    </section>
  );
}
