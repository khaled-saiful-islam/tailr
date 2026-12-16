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

function StepMark({ state }: { state: StepState }) {
  if (state === "done")
    return (
      <Check
        className="size-[18px] text-fit-strong"
        strokeWidth={2.5}
        aria-hidden
      />
    );
  if (state === "active")
    return (
      <span aria-hidden className="text-ink">
        <Spinner className="size-[18px]" />
      </span>
    );
  return (
    <span
      aria-hidden
      className="block size-3.5 rounded-full border-[1.5px] border-line-strong"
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
      <h2
        id="reading-steps"
        className="type-heading border-b-2 border-ink pb-3"
      >
        Progress
      </h2>
      <ol>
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
              className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 border-b border-line py-4"
            >
              <span className="grid h-6 place-items-center">
                <StepMark state={state} />
              </span>
              <span>
                <span
                  className={cn("block font-semibold", waiting && "text-ink-3")}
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
      <p className="mt-1 text-[0.875rem] text-ink-3">
        {elapsedLabel(seconds)} so far. It usually takes 20 to 40 seconds
        {scanned ? ", a little longer for a scan" : ""}. This page updates by
        itself.
      </p>

      {scanned && (
        <p className="mt-5 flex gap-2.5 border-t border-line pt-4 text-[0.9375rem] text-ink-2">
          <ScanText className="mt-0.5 size-4 shrink-0 text-chalk" aria-hidden />
          Your file is a scan or a photo, so Tailr is reading it like a person
          would. Check names and numbers carefully afterwards.
        </p>
      )}
    </section>
  );
}
