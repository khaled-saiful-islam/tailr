import { ArrowUp } from "lucide-react";
import { type KeyboardEvent, useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { hintLine } from "../words";

const MAX_CHARS = 1000;

/**
 * The box to type in, kept at the foot of the screen (above the tab bar on phones). Enter asks; Shift+Enter starts a new line.
 */
export function Composer({
  disabled,
  left,
  resetAt,
  error,
  onAsk,
  onStartOver,
}: {
  disabled: boolean;
  left: number;
  resetAt: string | null;
  error: string | null;
  /** Resolves true once asked, so the box can empty. */
  onAsk: (text: string) => Promise<boolean>;
  /** Shown when there's a chat to start over. */
  onStartOver?: () => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const wide = useMediaQuery("(min-width: 768px)");
  const closed = disabled || left <= 0;
  const submit = async () => {
    const question = text.trim();
    if (!question || closed) return;
    if (await onAsk(question)) setText("");
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return;
    event.preventDefault();
    void submit();
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] grain z-20 mt-2 bg-canvas pb-4 pt-3.5 lg:bottom-0"
    >
      <label htmlFor={id} className="sr-only">
        Your question
      </label>
      <div className="flex items-end gap-2.5">
        <textarea
          id={id}
          rows={1}
          value={text}
          maxLength={MAX_CHARS}
          disabled={closed}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={
            wide
              ? "Ask about this post, or ask for something practical"
              : "Ask a question"
          }
          className={cn(
            inputClass,
            "max-h-40 min-h-12 flex-1 resize-none px-3.5 py-3 [field-sizing:content]",
          )}
        />
        <Button
          type="submit"
          disabled={closed || !text.trim()}
          icon={<ArrowUp className="size-[1.125rem]" aria-hidden />}
          className="min-h-12 max-md:size-12 max-md:px-0"
          aria-label={wide ? undefined : "Ask"}
        >
          <span className="max-md:sr-only">Ask</span>
        </Button>
      </div>
      {error && (
        <p
          role="alert"
          className="mt-2 text-[0.875rem] font-semibold text-pink-deep"
        >
          {error}
        </p>
      )}
      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3 text-[0.8125rem] text-ink-2">
        <span>{hintLine(left, resetAt)}</span>
        {onStartOver && (
          <button
            type="button"
            disabled={disabled}
            onClick={onStartOver}
            className="min-h-9 font-semibold text-ink underline decoration-transparent decoration-2 underline-offset-[0.3em] hover:decoration-pink disabled:cursor-not-allowed disabled:text-ink-3"
          >
            Start over
          </button>
        )}
      </p>
    </form>
  );
}
