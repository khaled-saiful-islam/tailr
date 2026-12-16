import { Check } from "lucide-react";
import { useState } from "react";
import { FitTape } from "@/components/ui/FitTape";
import { scrollToSection, strengthWord } from "../strength";
import type { StrengthOut } from "../types";

/** Where each check is fixed in the builder. */
const CHECK_SECTION: Record<string, string> = {
  identity: "basics",
  contact: "basics",
  links: "basics",
  summary: "summary",
  experience: "experience",
  achievements: "experience",
  metrics: "experience",
  skills: "skills",
  education: "education",
  languages: "languages",
};

/**
 * How complete the profile is, measured quietly on the tape, then what to add next.
 * It sits in the side column, so it has no box of its own.
 */
export function StrengthPanel({ strength }: { strength: StrengthOut }) {
  const [showDone, setShowDone] = useState(false);
  const todo = strength.checks.filter((check) => !check.done);
  const done = strength.checks.filter((check) => check.done);

  return (
    <div>
      <p className="flex items-baseline justify-between gap-3">
        <span className="text-[0.9375rem] font-semibold">
          Profile completeness
        </span>
        <span className="type-figure text-[1.375rem]">
          {strength.score}
          <span className="text-[0.875rem] text-ink-3">%</span>
        </span>
      </p>
      <FitTape
        score={strength.score}
        size="row"
        label={strengthWord(strength.score)}
        measure="out of 100"
        className="mt-2"
      />
      <p className="mt-1.5 text-[0.875rem] text-ink-2">
        {strengthWord(strength.score)}.
        {todo.length === 0 &&
          " Tailr has everything it needs to write strong applications."}
      </p>

      {todo.length > 0 && (
        <div className="mt-4">
          <p className="text-[0.875rem] font-semibold">
            {todo.length === 1
              ? "One thing to add"
              : `${todo.length} things to add`}
          </p>
          <ul className="mt-1 border-t border-line">
            {todo.map((check) => (
              <li key={check.key} className="border-b border-line">
                <button
                  type="button"
                  onClick={() =>
                    scrollToSection(CHECK_SECTION[check.key] ?? "basics")
                  }
                  className="group w-full py-2.5 text-left"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-[0.9375rem] font-medium group-hover:underline">
                      {check.label}
                    </span>
                    <span className="type-figure shrink-0 text-[0.875rem] text-fit-strong">
                      +{check.weight}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-[0.8125rem] text-ink-2">
                    {check.hint}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {done.length > 0 && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowDone((v) => !v)}
            aria-expanded={showDone}
            className="text-[0.8125rem] font-semibold text-ink-2 underline-offset-2 hover:text-ink hover:underline"
          >
            {showDone ? "Hide" : "Show"} what's done ({done.length})
          </button>
          {showDone && (
            <ul className="mt-2 flex flex-col gap-1.5">
              {done.map((check) => (
                <li
                  key={check.key}
                  className="flex items-center gap-2 text-[0.875rem] text-ink-2"
                >
                  <Check className="size-3.5 text-fit-strong" aria-hidden />
                  {check.label}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
