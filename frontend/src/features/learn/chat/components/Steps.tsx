import { Check } from "lucide-react";
import { Spinner } from "@/components/ui/Spinner";
import type { ChatStep } from "../types";
import { stepText } from "../words";

/** What the answer did: a check once a step is done, the spool on the one under way. */
export function Steps({ steps }: { steps: ChatStep[] }) {
  if (steps.length === 0) return null;
  return (
    <ul data-steps className="mt-2.5 grid gap-1 text-[0.9375rem] text-ink-2">
      {steps.map((step) => (
        <li
          key={`${step.kind}:${step.label}`}
          aria-current={step.done ? undefined : "step"}
          className="flex items-start gap-2"
        >
          {step.done ? (
            <Check
              className="mt-[0.2em] size-4 shrink-0 text-teal-deep"
              strokeWidth={2.5}
              aria-hidden
            />
          ) : (
            <Spinner
              className="mt-[0.2em] size-4 shrink-0 text-teal-deep"
              label="Working"
            />
          )}
          <span className="min-w-0 break-words">{stepText(step)}</span>
        </li>
      ))}
    </ul>
  );
}
