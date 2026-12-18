import { useId } from "react";
import type { ExplainerContent } from "../types";
import { SheetSection } from "./SheetSection";
import { ProseText } from "./ProseText";

/** The example from the reader's field: filed under its own tab, never stated as fact. */
function Example({ example }: { example: ExplainerContent["example"] }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="mt-9">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1 border-b-2 border-ink">
        <h2
          id={headingId}
          className="index-tab type-tab rounded-b-none [--tab-ink:var(--ink)] [--tab:var(--surface-3)]"
        >
          Example
        </h2>
        <p className="pb-1 text-[0.875rem] text-ink-2">
          An illustration from {example.field}, not a real case.
        </p>
      </div>
      <p className="mt-3 whitespace-pre-line">
        <ProseText text={example.text} />
      </p>
    </section>
  );
}

/** A 5-minute explainer: what it is, why it matters, an example, the key points. */
export function ExplainerBody({ explainer }: { explainer: ExplainerContent }) {
  return (
    <>
      <SheetSection title="What it is" className="mt-0">
        <p className="whitespace-pre-line">
          <ProseText text={explainer.what_it_is} />
        </p>
      </SheetSection>
      <SheetSection title="Why it matters to you">
        <p className="whitespace-pre-line">
          <ProseText text={explainer.why_it_matters} />
        </p>
      </SheetSection>
      <Example example={explainer.example} />
      <SheetSection title="Key points">
        <ul>
          {explainer.key_points.map((point) => (
            <li
              key={point}
              className="grid grid-cols-[0.75rem_minmax(0,1fr)] gap-x-2.5 border-b border-line py-2.5"
            >
              <span
                aria-hidden
                className="mt-[0.6em] size-1.5 rounded-[1px] bg-ink"
              />
              <span>
                <ProseText text={point} />
              </span>
            </li>
          ))}
        </ul>
      </SheetSection>
    </>
  );
}
