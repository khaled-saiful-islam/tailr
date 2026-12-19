/** One question: tap to open why they ask it, what a strong answer covers, and your story. */
import { ChevronDown, MessageSquareText, TriangleAlert } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import type { FactRef } from "../api";
import { cn } from "@/lib/cn";
import type { Attempt, Mark } from "./api";
import { overall, scoreLabel, type Card } from "./model";
import { KindTag, MarkButtons, StoryBlock } from "./parts";
import { PracticeBox } from "./PracticeBox";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h4 className="type-label text-ink-2">{title}</h4>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function Status({ mark, attempt }: { mark?: Mark; attempt?: Attempt }) {
  const score = attempt ? overall(attempt.feedback.scores) : 0;
  return (
    <span className="flex flex-wrap items-center gap-2 text-[0.8125rem]">
      {mark === "confident" && (
        <span className="font-semibold text-teal-deep">Confident</span>
      )}
      {mark === "practice" && (
        <span className="font-semibold text-pink-deep">Needs practice</span>
      )}
      {attempt && (
        <span className="text-ink-2">Last practice: {scoreLabel(score)}</span>
      )}
    </span>
  );
}

export function QuestionCard({
  kitId,
  card,
  facts,
  mark,
  attempt,
  onMark,
}: {
  kitId: string;
  card: Card;
  facts: FactRef[];
  mark: Mark | undefined;
  attempt: Attempt | undefined;
  onMark: (mark: Mark | null) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [practising, setPractising] = useState(Boolean(attempt));

  return (
    <li className="rule-dots">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className="hover-lift flex w-full items-start gap-3 rounded-[2px] py-4 text-left sm:px-2"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <KindTag kind={card.kind} />
            {card.skill && (
              <span className="text-[0.8125rem] text-ink-2">{card.skill}</span>
            )}
          </span>
          <span className="mt-2 block text-[1.0625rem] font-semibold leading-snug">
            {card.question}
          </span>
          <span className="mt-1.5 block">
            <Status mark={mark} attempt={attempt} />
          </span>
        </span>
        <ChevronDown
          className={cn(
            "mt-1 size-5 shrink-0 text-ink-2 transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>

      {open && (
        <div id={id}>
          <div className="flex flex-col gap-5 pb-6 pt-1 sm:px-2">
            <Section title="Why they ask">
              <p className="text-ink-2">{card.why}</p>
            </Section>
            {card.strong.length > 0 && (
              <Section title="A strong answer covers">
                <ul className="flex flex-col gap-1">
                  {card.strong.map((point) => (
                    <li key={point} className="flex gap-2">
                      <span
                        aria-hidden
                        className="mt-2.5 size-1.5 shrink-0 rounded-[1px] bg-teal"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
            <Section
              title={
                card.kind === "gap" ? "Bridge from your work" : "Your story"
              }
            >
              <StoryBlock card={card} facts={facts} />
            </Section>
            {card.followUps.length > 0 && (
              <Section title="They may follow up with">
                <ul className="flex flex-col gap-1 text-ink-2">
                  {card.followUps.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </Section>
            )}
            {card.pitfall && (
              <p className="panel-pink flex gap-2 px-3.5 py-2.5 text-[0.9375rem]">
                <TriangleAlert
                  className="mt-0.5 size-4 shrink-0 text-pin"
                  aria-hidden
                />
                <span>
                  <span className="font-semibold">Avoid: </span>
                  {card.pitfall}
                </span>
              </p>
            )}
            <div className="rule-dots-top flex flex-wrap items-center justify-between gap-3 pt-4">
              <MarkButtons mark={mark} onMark={onMark} />
              {!practising && (
                <button
                  type="button"
                  onClick={() => setPractising(true)}
                  className="inline-flex min-h-10 items-center gap-1.5 text-[0.9375rem] font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
                >
                  <MessageSquareText className="size-4" aria-hidden />
                  Practise this answer
                </button>
              )}
            </div>
            {practising && (
              <PracticeBox
                kitId={kitId}
                questionId={card.id}
                attempt={attempt}
              />
            )}
          </div>
        </div>
      )}
    </li>
  );
}
