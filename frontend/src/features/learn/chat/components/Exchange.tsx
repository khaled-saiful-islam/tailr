import { ChevronRight, CircleAlert } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { type LiveAnswer, useLiveAnswer } from "../live";
import type { ChatMessage, ChatSource } from "../types";
import { FAILED, stepText, usedLine } from "../words";
import { AnswerText } from "./AnswerText";
import { AskChips } from "./Starters";
import { Steps } from "./Steps";

function Sources({ sources }: { sources: ChatSource[] }) {
  return (
    <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[0.875rem] text-ink-2">
      <p aria-hidden>Sources</p>
      <ol aria-label="Sources" className="flex flex-wrap gap-x-4 gap-y-1">
        {sources.map((source) => (
          <li key={source.number} className="min-w-0">
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="break-words font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.25em] hover:decoration-teal"
            >
              {source.number} {source.name}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

const MARKS = /\s*\[\d+(?:\s*,\s*\d+)*\]/g;

/** What a screen reader hears: each finished step, then the whole answer once (no marks). */
function announcement(live: LiveAnswer): string {
  if (live.status === "done") return live.text.replace(MARKS, "");
  if (live.status === "failed") return live.error ?? FAILED;
  const done = live.steps.filter((step) => step.done);
  const last = done[done.length - 1];
  return last ? stepText(last) : "";
}

function Folded({ live }: { live: LiveAnswer }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-1.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
        className="-ml-1 inline-flex min-h-9 items-center gap-1 rounded-[3px] px-1 text-[0.8125rem] text-ink-3 hover:bg-teal-tint hover:text-ink"
      >
        <ChevronRight
          className={cn(
            "size-3.5 transition-transform duration-150",
            open && "rotate-90",
          )}
          aria-hidden
        />
        {usedLine(live.sources)}
      </button>
      {open && <Steps steps={live.steps} />}
    </div>
  );
}

function Answer({
  answer,
  question,
  latest,
  disabled,
  onAsk,
}: {
  answer: ChatMessage;
  question: ChatMessage;
  latest: boolean;
  disabled: boolean;
  onAsk: (text: string) => void;
}) {
  const live = useLiveAnswer(answer);
  if (!live) return null;
  const writing = live.status === "writing";
  return (
    <>
      {live.status === "failed" ? (
        <div className="mt-3">
          <p className="flex gap-2 text-ink-2">
            <CircleAlert
              className="mt-0.5 size-5 shrink-0 text-pink-deep"
              aria-hidden
            />
            {live.error ?? FAILED}
          </p>
          {latest && (
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              disabled={disabled}
              onClick={() => onAsk(question.text)}
            >
              Ask again
            </Button>
          )}
        </div>
      ) : (
        <>
          {writing ? <Steps steps={live.steps} /> : <Folded live={live} />}
          {live.text && (
            <div className="mt-2.5" aria-hidden={writing || undefined}>
              <AnswerText
                text={live.text}
                sources={live.sources}
                writing={writing}
              />
            </div>
          )}
          {!writing && live.sources.length > 0 && (
            <Sources sources={live.sources} />
          )}
          {!writing && latest && (
            <AskChips
              label="Ask next"
              questions={live.followUps}
              disabled={disabled}
              onAsk={onAsk}
            />
          )}
        </>
      )}
      <p className="sr-only" aria-live="polite">
        {announcement(live)}
      </p>
    </>
  );
}

/** One question and its answer, divided from the next by a dotted rule. */
export function Exchange({
  question,
  answer,
  latest,
  disabled,
  onAsk,
}: {
  question: ChatMessage;
  answer: ChatMessage | undefined;
  latest: boolean;
  disabled: boolean;
  onAsk: (text: string) => void;
}) {
  return (
    <li className={cn("py-5", !latest && "rule-dots")}>
      <p className="text-[0.8125rem] font-semibold text-ink-3">You asked</p>
      <p className="mt-0.5 break-words font-display text-[1.375rem] font-[750] leading-[1.08] [font-stretch:75%]">
        {question.text}
      </p>
      {answer && (
        <Answer
          answer={answer}
          question={question}
          latest={latest}
          disabled={disabled}
          onAsk={onAsk}
        />
      )}
    </li>
  );
}
