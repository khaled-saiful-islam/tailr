import { cn } from "@/lib/cn";

/** Questions to tap: each asks itself. Round chips, like the app's choice chips. */
export function AskChips({
  label,
  questions,
  disabled,
  onAsk,
}: {
  label: string;
  questions: string[];
  disabled: boolean;
  onAsk: (question: string) => void;
}) {
  if (questions.length === 0) return null;
  return (
    <div className="mt-3.5">
      <p className="text-[0.8125rem] font-semibold text-ink-3" aria-hidden>
        {label}
      </p>
      <div
        role="group"
        aria-label={label}
        className="mt-2 flex flex-wrap gap-2"
      >
        {questions.map((question) => (
          <button
            key={question}
            type="button"
            disabled={disabled}
            onClick={() => onAsk(question)}
            className={cn(
              "min-h-10 rounded-full border-[1.5px] border-ink-3 px-3.5 py-1.5 text-left text-[0.875rem] font-semibold text-ink",
              "transition-colors duration-150 hover:bg-pink-tint disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent",
            )}
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A chat with no questions yet: what it's for, and four questions to start with. */
export function Starters({
  starters,
  disabled,
  onAsk,
}: {
  starters: string[];
  disabled: boolean;
  onAsk: (question: string) => void;
}) {
  return (
    <section className="mt-8">
      <h2 className="type-heading">Ask anything about this post</h2>
      <p className="mt-1.5 text-ink-2">
        I'll answer from the post first, and search the web when it doesn't say.
      </p>
      <AskChips
        label="Start with"
        questions={starters}
        disabled={disabled}
        onAsk={onAsk}
      />
    </section>
  );
}
