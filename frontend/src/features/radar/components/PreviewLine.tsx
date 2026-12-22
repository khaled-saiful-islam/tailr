import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Misregistered } from "@/components/riso/Misregistered";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import { JOB_SITES } from "@/lib/jobSites";
import type { PreviewOut } from "../api";

const FRESHNESS: Record<number, string> = {
  1: "the last 24 hours",
  3: "the last 3 days",
  7: "the last week",
};

/** Plain-language reasons for jobs the check left out. */
const DROPPED: Record<string, (n: number) => string> = {
  off_target: (n) =>
    `${n} ${n === 1 ? "wasn't" : "weren't"} the kind of role you're after`,
  duplicate: (n) =>
    `${n} ${n === 1 ? "was" : "were"} the same job on another site`,
  too_old: (n) => `${n} ${n === 1 ? "was" : "were"} posted too long ago`,
  location: (n) =>
    `${n} ${n === 1 ? "was" : "were"} outside the places you chose`,
  work_mode: (n) => `${n} didn't offer the way you want to work`,
  job_type: (n) => `${n} ${n === 1 ? "was" : "were"} a different type of job`,
  seniority: (n) => `${n} ${n === 1 ? "was" : "were"} at a different level`,
  salary: (n) => `${n} paid below your minimum`,
  no_salary: (n) => `${n} didn't show a salary`,
  excluded_word: (n) => `${n} mentioned a word you leave out`,
  excluded_company: (n) =>
    `${n} ${n === 1 ? "was" : "were"} at companies you leave out`,
  missing_must_have: (n) =>
    `${n} didn't mention any of the words a job must mention`,
};

interface PreviewLineProps {
  preview: PreviewOut | undefined;
  scanning: boolean;
  error: string | null;
  freshness: number;
  hasRoles: boolean;
  /** The settings changed since the check on screen. */
  outdated: boolean;
  onRescan: () => void;
}

/** The count, printed: "About" over a big misregistered figure, the words beside it. */
function Count({ matching }: { matching: number }) {
  return (
    <p className="mt-3 flex items-end gap-3">
      <span className="sr-only">
        About {matching} recent {matching === 1 ? "job fits" : "jobs fit"} these
        settings
      </span>
      <span aria-hidden className="flex flex-col">
        <span className="text-[0.875rem] font-semibold text-ink-2">About</span>
        <Misregistered
          text={String(matching)}
          className="mt-2 text-[5.25rem] font-extrabold leading-[0.78]"
        />
      </span>
      <span aria-hidden className="pb-0.5 font-semibold leading-snug">
        recent {matching === 1 ? "job fits" : "jobs fit"}
        <br />
        these settings
      </span>
    </p>
  );
}

function Headline({
  preview,
  scanning,
  error,
  freshness,
  hasRoles,
}: Omit<PreviewLineProps, "outdated" | "onRescan">) {
  if (!hasRoles)
    return (
      <p className="mt-2 text-[0.9375rem] text-ink-2">
        Add a job title and Tailr can check how many recent jobs fit.
      </p>
    );
  if (error) return <p className="mt-2 text-pin">{error}</p>;
  if (preview)
    return (
      <div className={cn("transition-opacity", scanning && "opacity-50")}>
        <Count matching={preview.matching} />
        <p className="mt-3 text-[0.9375rem] text-ink-2">
          Out of {preview.found} posted in{" "}
          {FRESHNESS[freshness] ?? "recent days"}.
        </p>
      </div>
    );
  if (scanning)
    return (
      <p className="mt-2 flex gap-2 text-[0.9375rem] text-ink-2">
        <Spinner className="mt-1 size-4 shrink-0" />
        Checking {JOB_SITES}. About half a minute; keep editing.
      </p>
    );
  return (
    <p className="mt-2 text-[0.9375rem] text-ink-2">
      Check how many recent jobs on {JOB_SITES} fit these settings.
    </p>
  );
}

/**
 * The quick check, on a pale teal ticket: about how many recent jobs fit, printed as a big
 * figure, with its Check button. It's only a preview: "Save and find jobs" is what puts
 * jobs on the Jobs page.
 */
export function PreviewLine(props: PreviewLineProps) {
  const { preview, scanning, error, hasRoles, outdated, onRescan } = props;
  const [showDropped, setShowDropped] = useState(false);
  const dropped = Object.entries(preview?.dropped ?? {}).filter(
    ([, n]) => n > 0,
  );
  const left = dropped.reduce((sum, [, n]) => sum + n, 0);
  const checkedAt =
    preview && hasRoles && !error && !scanning ? preview.searched_at : null;

  return (
    <section
      aria-labelledby="quick-check"
      aria-live="polite"
      className="panel-teal px-5 pb-5 pt-5 sm:px-6"
    >
      <h2 id="quick-check" className="type-heading text-[1.5rem]">
        Quick check
      </h2>
      <Headline {...props} />
      {checkedAt && (
        <p className="mt-1 text-[0.875rem] text-ink-2">
          Checked {relativeTime(checkedAt)}.
          {outdated && " You've changed your settings since."}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          variant="secondary"
          size="sm"
          icon={
            <RefreshCw
              className={cn("size-3.5", scanning && "animate-spin")}
              aria-hidden
            />
          }
          onClick={onRescan}
          disabled={scanning || !hasRoles}
        >
          {scanning ? "Checking" : preview ? "Check again" : "Check"}
        </Button>
        {checkedAt && dropped.length > 0 && (
          <button
            type="button"
            onClick={() => setShowDropped((v) => !v)}
            aria-expanded={showDropped}
            className="inline-flex min-h-9 items-center text-[0.875rem] font-semibold underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
          >
            {showDropped ? "Hide why" : `Why ${left} were left out`}
          </button>
        )}
      </div>
      {checkedAt && showDropped && (
        <ul className="rule-dots-top mt-4 flex flex-col gap-1.5 pt-3 text-[0.875rem] text-ink-2">
          {dropped.map(([reason, count]) => (
            <li key={reason}>
              {DROPPED[reason]?.(count) ?? `${count} left out (${reason})`}
            </li>
          ))}
        </ul>
      )}
      <p className="rule-dots-top mt-5 pt-3 text-[0.8125rem] text-ink-2">
        Only a preview. Save and find jobs puts the jobs on your Jobs page.
      </p>
    </section>
  );
}
