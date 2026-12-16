import { Check, CircleDashed } from "lucide-react";
import type { MatchDetail } from "../api";
import { PART_LABEL, PART_ORDER, sentence } from "../format";
import { TailrsTake } from "./TailrsTake";

/** Each part of the match as a figure over a plain bar. */
function Breakdown({ parts }: { parts: MatchDetail["parts"] }) {
  const shown = PART_ORDER.filter((part) => parts[part] !== undefined);
  return (
    <dl className="flex flex-col gap-3">
      {shown.map((part) => (
        // A <dl> row holds its <dt> and <dd> directly; the bar is a decorative third cell.
        <div
          key={part}
          className="grid grid-cols-[1fr_auto] items-baseline gap-x-3 text-[0.875rem]"
        >
          <dt className="text-ink-2">{PART_LABEL[part]}</dt>
          <dd className="type-figure">{parts[part]}</dd>
          <dd
            aria-hidden
            className="col-span-2 mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3"
          >
            <div
              className="h-full rounded-full bg-ink"
              style={{ width: `${parts[part]}%` }}
            />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Tailr's take, the match broken into parts, and what fits and what's missing. */
export function WhyThisMatch({ detail }: { detail: MatchDetail }) {
  const review = detail.review;
  return (
    <div className="flex flex-col gap-6">
      {review.headline && <TailrsTake text={review.headline} />}
      <Breakdown parts={detail.parts} />
      {review.why.length > 0 && (
        <div>
          <h3 className="type-label">Why you match</h3>
          <ul className="mt-2 flex flex-col gap-2">
            {review.why.map((reason) => (
              <li
                key={reason}
                className="flex gap-2.5 text-[0.9375rem] text-ink-2"
              >
                <Check
                  className="mt-0.5 size-4 shrink-0 text-fit-strong"
                  aria-hidden
                />
                {reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      {review.gaps.length > 0 && (
        <div>
          <h3 className="type-label">What's missing</h3>
          <ul className="mt-2 flex flex-col gap-3">
            {review.gaps.map((gap) => (
              <li key={gap.text} className="flex gap-2.5 text-[0.9375rem]">
                <CircleDashed
                  className="mt-0.5 size-4 shrink-0 text-fit-stretch"
                  aria-hidden
                />
                <span>
                  <span className="font-medium">{sentence(gap.text)}</span>
                  <span className="block text-ink-2">{gap.tip}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
