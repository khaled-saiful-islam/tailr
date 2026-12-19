/** Small pieces shared by the interview cards: the kind tag, marks, and your story. */
import { Check, CircleDot, Quote } from "lucide-react";
import type { FactRef } from "../api";
import { sourcesFor } from "../edit";
import { cn } from "@/lib/cn";
import type { Mark, Story } from "./api";
import { KIND_LABEL, type Card } from "./model";

/** Each kind of question prints as its own chip in the two inks: filled or outlined. */
const KIND_TONE: Record<Card["kind"], string> = {
  role: "[--label-bg:var(--teal-deep)] [--label-fg:var(--on-deep)] [--label-edge:transparent]",
  experience:
    "[--label-bg:transparent] [--label-fg:var(--teal-deep)] [--label-edge:var(--teal-deep)]",
  gap: "[--label-bg:transparent] [--label-fg:var(--ink)] [--label-edge:var(--pink)]",
  situational:
    "[--label-bg:transparent] [--label-fg:var(--ink)] [--label-edge:var(--ink)]",
  motivation:
    "[--label-bg:var(--pink)] [--label-fg:var(--on-pink)] [--label-edge:transparent]",
  likely:
    "[--label-bg:transparent] [--label-fg:var(--ink-2)] [--label-edge:var(--ink-3)]",
};

export function KindTag({ kind }: { kind: Card["kind"] }) {
  return (
    <span className={cn("label-chip", KIND_TONE[kind])}>
      {KIND_LABEL[kind]}
    </span>
  );
}

/** "I'm confident" / "Needs practice": press again to clear. */
export function MarkButtons({
  mark,
  onMark,
  keys = false,
}: {
  mark: Mark | undefined;
  onMark: (mark: Mark | null) => void;
  keys?: boolean;
}) {
  const options: { value: Mark; label: string; key: string }[] = [
    { value: "confident", label: "I'm confident", key: "C" },
    { value: "practice", label: "Needs practice", key: "P" },
  ];
  return (
    <div
      role="group"
      aria-label="How ready you feel"
      className="flex flex-wrap gap-2"
    >
      {options.map((option) => {
        const on = mark === option.value;
        const Icon = option.value === "confident" ? Check : CircleDot;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={on}
            aria-keyshortcuts={keys ? option.key : undefined}
            onClick={() => onMark(on ? null : option.value)}
            className={cn(
              "inline-flex min-h-10 items-center gap-1.5 rounded-[3px] px-3.5 text-[0.875rem] font-semibold transition-colors",
              on && option.value === "confident"
                ? "bg-teal-deep text-on-deep"
                : on
                  ? "bg-pink text-on-pink"
                  : "text-ink shadow-[inset_0_0_0_1.75px_var(--ink)] hover:bg-pink-tint",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {option.label}
            {keys && (
              <kbd className="ml-0.5 hidden rounded-[2px] border border-current/40 px-1 text-[0.6875rem] font-semibold sm:inline">
                {option.key}
              </kbd>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Sources({
  factIds,
  facts,
}: {
  factIds: string[];
  facts: FactRef[];
}) {
  const sources = sourcesFor(factIds, facts);
  if (!sources.length) return null;
  return (
    <div className="mt-3 flex gap-1.5 text-[0.8125rem] text-ink-2">
      <Quote className="mt-0.5 size-3.5 shrink-0 text-teal-deep" aria-hidden />
      <p>
        <span className="font-medium">From your profile: </span>
        {sources.map((s) => `${s.text} (${s.owner})`).join(" / ")}
      </p>
    </div>
  );
}

/** "[how you found the cause]": a detail only you can add, highlighted so it's not missed. */
export function WithPrompts({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[^\]]+\])/).map((part, index) =>
        part.startsWith("[") && part.endsWith("]") ? (
          <mark key={index} className="highlight text-ink">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

const STAR: {
  key: keyof Omit<Story, "fact_ids">;
  letter: string;
  label: string;
}[] = [
  { key: "situation", letter: "S", label: "Situation" },
  { key: "task", letter: "T", label: "Task" },
  { key: "action", letter: "A", label: "Action" },
  { key: "result", letter: "R", label: "Result" },
];

/** Your story as Situation, Task, Action, Result, with the profile lines it comes from. */
export function StoryBlock({ card, facts }: { card: Card; facts: FactRef[] }) {
  if (card.story)
    return (
      <div>
        <ol className="flex flex-col gap-2.5">
          {STAR.map((part) => (
            <li key={part.key} className="flex gap-3">
              <span
                aria-hidden
                className="type-figure grid size-7 shrink-0 place-items-center rounded-[2px] bg-teal-tint text-[1rem] text-teal-deep"
              >
                {part.letter}
              </span>
              <p className="pt-0.5 leading-relaxed">
                <span className="sr-only">{part.label}: </span>
                <WithPrompts text={card.story?.[part.key] ?? ""} />
              </p>
            </li>
          ))}
        </ol>
        <Sources factIds={card.factIds} facts={facts} />
      </div>
    );
  if (card.storyText)
    return (
      <div>
        <p className="leading-relaxed">{card.storyText}</p>
        <Sources factIds={card.factIds} facts={facts} />
      </div>
    );
  return (
    <p className="text-ink-2">
      {card.kind === "gap"
        ? "Your profile has no direct story for this. That's fine: say so plainly, then bridge from the closest work you've done and how you'd get up to speed."
        : "No story from your profile fits this one. Answer from what the job ad says, and keep it short."}
    </p>
  );
}
