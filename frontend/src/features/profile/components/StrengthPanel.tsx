import { Check } from "lucide-react";
import { useState } from "react";
import { scrollToSection, strengthWord } from "../strength";
import type { StrengthOut } from "../types";
import { Ticket } from "./PageHero";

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

const FIRST_SHOWN = 3;
const TOGGLE =
  "min-h-11 text-[0.875rem] font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal";

/**
 * What to add next, on a ticket beside the title: pink while something is missing, teal
 * once Tailr has everything it needs. The score itself is the page's big figure.
 */
export function StrengthPanel({ strength }: { strength: StrengthOut }) {
  const [showDone, setShowDone] = useState(false);
  const [showAll, setShowAll] = useState(false);
  // Worth the most first; a long list waits behind "Show more" so the ticket stays
  // about as tall as the title beside it.
  const todo = strength.checks
    .filter((check) => !check.done)
    .sort((a, b) => b.weight - a.weight);
  const shown = showAll ? todo : todo.slice(0, FIRST_SHOWN);
  const hidden = todo.length - FIRST_SHOWN;
  const done = strength.checks.filter((check) => check.done);
  const word = strengthWord(strength.score);

  return (
    <Ticket
      tone={todo.length ? "pink" : "teal"}
      title={
        todo.length === 0
          ? word
          : todo.length === 1
            ? "One thing to add"
            : `${todo.length} things to add`
      }
    >
      {todo.length === 0 && (
        <p>Tailr has everything it needs to write strong applications.</p>
      )}

      {todo.length > 0 && (
        <>
          <ul aria-label="Things to add" className="rule-dots-top mt-1">
            {shown.map((check, index) => (
              <li key={check.key} className="rule-dots">
                <button
                  type="button"
                  onClick={() =>
                    scrollToSection(CHECK_SECTION[check.key] ?? "basics")
                  }
                  className="group w-full py-2 text-left"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold text-ink decoration-pink-deep decoration-2 underline-offset-[0.25em] group-hover:underline">
                      {check.label}
                    </span>
                    <span className="type-figure shrink-0 text-[1.0625rem] text-ink">
                      +{check.weight}
                    </span>
                  </span>
                  {/* The next step gets its how-to; the rest stay one line each. */}
                  {index === 0 && (
                    <span className="mt-0.5 block text-[0.875rem] text-ink-2">
                      {check.hint}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {(hidden > 0 || done.length > 0) && (
        <div className="mt-1 flex flex-wrap gap-x-5">
          {hidden > 0 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              aria-expanded={showAll}
              className={TOGGLE}
            >
              {showAll ? "Show fewer" : `Show ${hidden} more`}
            </button>
          )}
          {done.length > 0 && (
            <button
              type="button"
              onClick={() => setShowDone((v) => !v)}
              aria-expanded={showDone}
              className={TOGGLE}
            >
              {showDone ? "Hide" : "Show"} what's done ({done.length})
            </button>
          )}
        </div>
      )}
      {showDone && (
        <ul className="mb-2 grid gap-x-4 gap-y-1.5 sm:grid-cols-2 xl:grid-cols-1">
          {done.map((check) => (
            <li
              key={check.key}
              className="flex items-center gap-2 text-[0.875rem] text-ink-2"
            >
              <Check
                className="size-3.5 shrink-0 text-teal-deep"
                strokeWidth={2.5}
                aria-hidden
              />
              {check.label}
            </li>
          ))}
        </ul>
      )}
    </Ticket>
  );
}
