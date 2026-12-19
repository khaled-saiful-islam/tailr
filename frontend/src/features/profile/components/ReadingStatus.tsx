import { Check, ScanText } from "lucide-react";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import { elapsedLabel, stepLine, STEPS, type ScanStage } from "../reading";

function useSeconds(since: string | undefined): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  if (!since) return 0;
  return Math.max(0, Math.round((now - new Date(since).getTime()) / 1000));
}

type StepState = "done" | "active" | "waiting";

const SR_STATE: Record<StepState, string> = {
  done: ", done",
  active: ", in progress",
  waiting: ", waiting",
};

/**
 * A printed slot per step: done is pressed solid in teal with a check, the step under way
 * is an outlined slot with a spinner, later steps are empty slots.
 */
function StepMark({ state }: { state: StepState }) {
  if (state === "done")
    return (
      <span
        aria-hidden
        className="relative isolate grid size-7 place-items-center text-on-deep before:absolute before:inset-0 before:-z-10 before:rotate-[-5deg] before:rounded-[2px] before:bg-teal-deep before:[filter:url(#speckle)]"
      >
        <Check className="size-[18px]" strokeWidth={2.5} />
      </span>
    );
  if (state === "active")
    return (
      <span
        aria-hidden
        className="grid size-7 place-items-center rounded-[2px] text-ink shadow-[inset_0_0_0_2px_var(--ink)]"
      >
        <Spinner className="size-4" />
      </span>
    );
  return (
    <span
      aria-hidden
      className="block size-7 rounded-[2px] shadow-[inset_0_0_0_1.5px_var(--ink-3)]"
    />
  );
}

/** Where the read is: the steps on hairlines, one live line, how long it's taking. */
export function ReadingStatus({
  stage,
  startedAt,
  scanned,
}: {
  stage: ScanStage;
  startedAt?: string;
  /** The file was a scan or photo, so it's read like a picture (slower). */
  scanned?: boolean;
}) {
  const seconds = useSeconds(startedAt);
  const here = STEPS.findIndex((step) => step.stage === stage);

  return (
    <section aria-labelledby="reading-steps">
      <h2 id="reading-steps" className="rule-top type-heading">
        Progress
      </h2>
      <ol className="mt-2">
        {STEPS.map((step, index) => {
          const state: StepState =
            index < here || stage === "done"
              ? "done"
              : index === here
                ? "active"
                : "waiting";
          const waiting = state === "waiting";
          return (
            <li
              key={step.stage}
              className="rule-dots grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-4 py-4"
            >
              <span className="grid h-7 place-items-center">
                <StepMark state={state} />
              </span>
              <span>
                <span
                  className={cn(
                    "block font-semibold leading-7",
                    waiting && "text-ink-2",
                  )}
                >
                  {step.label}
                  <span className="sr-only">{SR_STATE[state]}</span>
                </span>
                <span
                  className={cn(
                    "mt-0.5 block text-[0.9375rem]",
                    waiting ? "text-ink-3" : "text-ink-2",
                  )}
                >
                  {step.detail}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      <p className="mt-5 font-semibold" role="status" aria-live="polite">
        {stepLine(stage)}
      </p>
      <p className="mt-1 text-[0.875rem] text-ink-2">
        {elapsedLabel(seconds)} so far. It usually takes 20 to 40 seconds
        {scanned ? ", a little longer for a scan" : ""}. This page updates by
        itself.
      </p>

      {scanned && (
        <p className="panel-teal mt-6 flex gap-2.5 px-4 py-3 text-[0.9375rem] text-ink-2">
          <ScanText
            className="mt-0.5 size-4 shrink-0 text-teal-deep"
            aria-hidden
          />
          Your file is a scan or a photo, so Tailr is reading it like a person
          would. Check names and numbers carefully afterwards.
        </p>
      )}
    </section>
  );
}
