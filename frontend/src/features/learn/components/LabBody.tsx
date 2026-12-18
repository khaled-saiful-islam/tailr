import { useId } from "react";
import { cn } from "@/lib/cn";
import type { LabContent } from "../types";
import { COST_WORDS } from "../words";
import { CodeBlock } from "./CodeBlock";
import { SheetSection } from "./SheetSection";
import { ProseText } from "./ProseText";

function YouNeed({ tools }: { tools: LabContent["you_need"] }) {
  return (
    <ul>
      {tools.map((item) => (
        <li
          key={item.tool}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-b border-line py-2.5"
        >
          <span className="min-w-0">
            <span className="font-semibold">{item.tool}</span>
            {item.note && (
              <span className="mt-0.5 block text-[0.875rem] text-ink-2">
                {item.note}
              </span>
            )}
          </span>
          <span
            className={cn(
              "type-label text-right",
              item.cost === "paid" ? "font-bold text-ink" : "text-ink-2",
            )}
          >
            {COST_WORDS[item.cost]}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Steps({ steps }: { steps: LabContent["steps"] }) {
  return (
    <ol>
      {steps.map((step, index) => (
        <li
          key={`${index}-${step.title}`}
          className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 border-b border-line py-4"
        >
          <span
            aria-hidden
            className="type-figure pt-0.5 text-[1.625rem] leading-none"
          >
            {index + 1}
          </span>
          <div className="min-w-0">
            <p className="font-semibold leading-snug">
              <span className="sr-only">Step {index + 1}: </span>
              {step.title}
            </p>
            <p className="mt-1 whitespace-pre-line text-ink-2">
              <ProseText text={step.detail} />
            </p>
            {step.code && (
              <CodeBlock
                code={step.code}
                label={`code for step ${index + 1}`}
              />
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Ticks for your own eyes while you work through the lab; nothing is sent. */
function CheckList({ items }: { items: string[] }) {
  const base = useId();
  return (
    <ul>
      {items.map((item, index) => (
        <li key={item} className="border-b border-line py-2.5">
          <label
            htmlFor={`${base}-${index}`}
            className="flex cursor-pointer items-start gap-3"
          >
            <input
              id={`${base}-${index}`}
              type="checkbox"
              className="mt-1 size-4 shrink-0 accent-[var(--primary)]"
            />
            <span>
              <ProseText text={item} />
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}

/** A 30-minute lab: the goal, what you need, the steps, how to check, and how to talk about it. */
export function LabBody({ lab }: { lab: LabContent }) {
  return (
    <>
      <p className="text-[1.125rem] leading-relaxed">
        <span className="font-semibold">Goal: </span>
        <ProseText text={lab.goal} />
      </p>
      <SheetSection title="What you need">
        <YouNeed tools={lab.you_need} />
      </SheetSection>
      <SheetSection title="Steps">
        <Steps steps={lab.steps} />
      </SheetSection>
      <SheetSection title="Check your result">
        <CheckList items={lab.check} />
      </SheetSection>
      <SheetSection title="In an interview">
        <p className="text-ink-2">
          <ProseText text={lab.interview} />
        </p>
      </SheetSection>
    </>
  );
}
