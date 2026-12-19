import { Check, CircleDashed } from "lucide-react";
import { FitTape } from "@/components/ui/FitTape";
import { cn } from "@/lib/cn";
import type { MatchDetail } from "../api";
import { LOW_PART, PART_LABEL, PART_ORDER, sentence } from "../format";
import { RuleHeading } from "./marks";
import { TailrsTake } from "./TailrsTake";

/**
 * Each part of the match on its own dotted line: the part, a tape of its own, and its
 * figure. Parts well below the rest print their figure in deep pink.
 */
function Breakdown({ parts }: { parts: MatchDetail["parts"] }) {
  const shown = PART_ORDER.filter((part) => parts[part] !== undefined);
  return (
    <dl className="rule-dots-top">
      {shown.map((part) => {
        const value = parts[part]!;
        const low = value < LOW_PART;
        return (
          // A <dl> row holds its <dt> and <dd>s; the tape is a decorative cell.
          <div
            key={part}
            className="rule-dots grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-4 gap-y-2 py-3.5 sm:grid-cols-[12.5rem_minmax(0,1fr)_4.5rem] sm:items-center"
          >
            <dt className="font-semibold">{PART_LABEL[part]}</dt>
            <dd
              aria-hidden
              className="col-span-2 row-start-2 sm:col-span-1 sm:col-start-2 sm:row-start-1"
            >
              <FitTape score={value} size="row" />
            </dd>
            <dd
              className={cn(
                "type-figure text-right text-[1.875rem] leading-[0.8] sm:col-start-3 sm:row-start-1",
                low ? "text-pink-deep" : "text-ink",
              )}
            >
              {value}
              <span className="ml-px text-[0.55em]">%</span>
              {low && <span className="sr-only"> (low)</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function WhyYou({ reasons }: { reasons: string[] }) {
  return (
    <div>
      <h3 className="text-[1.0625rem] font-semibold">Why you match</h3>
      <ul className="mt-3 flex flex-col gap-2.5">
        {reasons.map((reason) => (
          <li key={reason} className="flex gap-2.5 text-[0.9375rem] text-ink-2">
            <Check
              className="mt-1 size-4 shrink-0 text-teal-deep"
              strokeWidth={2.5}
              aria-hidden
            />
            {reason}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What's missing, on a pale pink slip: pink marks what needs you. */
function Missing({ gaps }: { gaps: MatchDetail["review"]["gaps"] }) {
  return (
    <div className="panel-pink self-start px-5 py-4">
      <h3 className="text-[1.0625rem] font-semibold">What's missing</h3>
      <ul className="mt-3 flex flex-col gap-3.5">
        {gaps.map((gap) => (
          <li key={gap.text} className="flex gap-2.5 text-[0.9375rem]">
            <CircleDashed
              className="mt-1 size-4 shrink-0 text-pink-deep"
              strokeWidth={2.5}
              aria-hidden
            />
            <span>
              <span className="font-semibold">{sentence(gap.text)}</span>
              <span className="mt-0.5 block text-ink-2">{gap.tip}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * How well you match, laid open: Tailr's take, the match broken into its parts, then
 * why you fit and what's missing.
 */
export function WhyThisMatch({ detail }: { detail: MatchDetail }) {
  const review = detail.review;
  return (
    <section
      id="how-well"
      aria-labelledby="how-well-heading"
      className="scroll-mt-6"
    >
      <RuleHeading id="how-well-heading">How well you match</RuleHeading>
      {review.headline && (
        <TailrsTake text={review.headline} className="mt-4" />
      )}
      <div className="mt-6">
        <Breakdown parts={detail.parts} />
      </div>
      {(review.why.length > 0 || review.gaps.length > 0) && (
        <div className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {review.why.length > 0 && <WhyYou reasons={review.why} />}
          {review.gaps.length > 0 && <Missing gaps={review.gaps} />}
        </div>
      )}
    </section>
  );
}
