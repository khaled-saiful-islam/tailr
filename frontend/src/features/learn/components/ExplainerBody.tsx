import { ArrowDown, ArrowRight } from "lucide-react";
import type { ExplainerContent } from "../types";
import { ProseText } from "./ProseText";
import { SheetSection } from "./SheetSection";

/** One prose part of the explainer, at a comfortable reading measure. */
function Prose({ text, lead = false }: { text: string; lead?: boolean }) {
  return (
    <p
      className={
        lead
          ? "max-w-[62ch] whitespace-pre-line text-[1.1875rem] leading-[1.6] text-ink md:text-[1.25rem]"
          : "max-w-[68ch] whitespace-pre-line text-[1.0625rem] leading-[1.7] text-ink"
      }
    >
      <ProseText text={text} />
    </p>
  );
}

/**
 * The worked example from the reader's field, printed on a teal panel and never stated as
 * fact: the scene, then the task before, an arrow, and the task after.
 */
function Example({ example }: { example: ExplainerContent["example"] }) {
  return (
    <SheetSection
      title="Example"
      aside={
        <p className="text-[0.875rem] text-ink-2">
          An illustration from {example.field}, not a real case.
        </p>
      }
    >
      <div className="panel-teal mt-4 px-4 py-5 sm:px-6 md:px-7 md:py-6">
        <Prose text={example.situation} />
        <div className="mt-5 grid items-stretch gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-3">
          <div className="rounded-[2px] bg-paper p-4 shadow-[inset_0_0_0_1.5px_var(--ink-3)] md:p-5">
            <p className="tag-outline">Before</p>
            <p className="mt-2.5 leading-[1.6] text-ink-2">
              <ProseText text={example.before} />
            </p>
          </div>
          <span
            aria-hidden
            className="grid place-items-center py-1 text-teal-deep md:py-0"
          >
            <ArrowDown className="size-7 md:hidden" strokeWidth={2.5} />
            <ArrowRight className="hidden size-8 md:block" strokeWidth={2.5} />
          </span>
          <div className="rounded-[2px] bg-paper p-4 shadow-[inset_0_0_0_2.25px_var(--teal-deep)] md:p-5">
            <p className="label-chip [--label-bg:var(--teal-deep)] [--label-edge:transparent] [--label-fg:var(--on-deep)]">
              After
            </p>
            <p className="mt-2.5 leading-[1.6] text-ink">
              <ProseText text={example.after} />
            </p>
          </div>
        </div>
      </div>
    </SheetSection>
  );
}

/** Words a beginner may not know, each with a plain meaning: a small glossary. */
function Terms({ terms }: { terms: ExplainerContent["terms"] }) {
  return (
    <SheetSection title="Words to know">
      <dl className="max-w-[68ch]">
        {terms.map((item) => (
          <div
            key={item.term}
            className="rule-dots grid gap-x-6 gap-y-0.5 pb-3 pt-2.5 sm:grid-cols-[11rem_minmax(0,1fr)]"
          >
            <dt className="font-display text-[1.1875rem] font-[750] leading-tight [font-stretch:75%]">
              <ProseText text={item.term} />
            </dt>
            <dd className="text-ink-2">
              <ProseText text={item.meaning} />
            </dd>
          </div>
        ))}
      </dl>
    </SheetSection>
  );
}

/** Prose paragraphs, one after another. */
function Paragraphs({ texts }: { texts: string[] }) {
  return (
    <div className="space-y-4">
      {texts.map((text) => (
        <Prose key={text} text={text} />
      ))}
    </div>
  );
}

/**
 * A 5-minute explainer of one post: the gist first and larger, the post in full, how it
 * works, general background for a short story, a worked example, why it matters, the key
 * points, and any words to know.
 */
export function ExplainerBody({ explainer }: { explainer: ExplainerContent }) {
  const { details, background } = explainer;
  return (
    <>
      <SheetSection title="The gist" className="mt-0">
        <Prose text={explainer.gist} lead />
      </SheetSection>
      {details.length > 0 && (
        <SheetSection title="In detail">
          <Paragraphs texts={details} />
        </SheetSection>
      )}
      <SheetSection title="How it works">
        <Prose text={explainer.how_it_works} />
      </SheetSection>
      {background.length > 0 && (
        <SheetSection
          title="Background"
          aside={
            <p className="text-[0.875rem] text-ink-2">
              General context, not from the post.
            </p>
          }
        >
          <Paragraphs texts={background} />
        </SheetSection>
      )}
      <Example example={explainer.example} />
      <SheetSection title="Why it matters to you">
        <Prose text={explainer.why_it_matters} />
      </SheetSection>
      <SheetSection title="Key points">
        <ul className="max-w-[68ch]">
          {explainer.key_points.map((point) => (
            <li
              key={point}
              className="rule-dots grid grid-cols-[0.875rem_minmax(0,1fr)] gap-x-3 pb-3 pt-2.5 text-[1.0625rem] leading-[1.6]"
            >
              <span
                aria-hidden
                className="mt-[0.5em] size-2.5 rounded-[1px] bg-pink"
              />
              <span>
                <ProseText text={point} />
              </span>
            </li>
          ))}
        </ul>
      </SheetSection>
      {explainer.terms.length > 0 && <Terms terms={explainer.terms} />}
    </>
  );
}
