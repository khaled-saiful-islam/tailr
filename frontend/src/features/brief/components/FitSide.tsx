import { Misregistered } from "@/components/riso/Misregistered";
import { fitLabel, fitLevel } from "@/components/ui/fit";
import { cn } from "@/lib/cn";
import { TailorAction } from "@/features/kits/components/TailorAction";
import type { MatchDetail } from "../api";
import { FullAdAction } from "./FullAdAction";
import { MinimumScale } from "./MinimumScale";
import { TrackerRow } from "./TrackerRow";

const levelText = {
  strong: "text-fit-strong",
  good: "text-fit-good",
  stretch: "text-fit-stretch",
  low: "text-fit-low",
} as const;

/**
 * The job page's side column: the match printed as a big misregistered figure over the
 * tape (with your minimum marked), the one thing to do next, and where the job stands.
 * It stays in view while you read the breakdown beside it.
 */
export function FitSide({ detail, bar }: { detail: MatchDetail; bar: number }) {
  const level = fitLevel(detail.score);
  return (
    <div className="lg:sticky lg:top-6">
      <section aria-labelledby="fit-score" className="rule-top">
        <h2 id="fit-score" className="sr-only">
          Your match
        </h2>
        <div className="flex items-end justify-between gap-4 pt-1">
          <p
            className={cn(
              "type-label pb-1.5 text-[0.9375rem]",
              levelText[level],
            )}
          >
            {fitLabel[level]}
          </p>
          <p aria-hidden className="flex items-baseline leading-[0.78]">
            <Misregistered
              text={String(detail.score)}
              className="text-[clamp(5rem,3.6rem+3.4vw,6.75rem)] font-extrabold"
            />
            <span className="type-figure ml-1 text-[2rem] text-ink">%</span>
          </p>
        </div>
        <MinimumScale score={detail.score} bar={bar} className="mt-4" />
        <p className="mt-3 text-[0.875rem] text-ink-2">
          {detail.job.short_ad
            ? "A rough guess from the start of the ad."
            : "Based on your skills, job title, experience, location and work mode, and pay."}{" "}
          <a
            href="#how-well"
            className="font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
          >
            See each part
          </a>
        </p>
      </section>
      <div className="mt-6">
        {detail.job.short_ad ? (
          <FullAdAction detail={detail} />
        ) : (
          <TailorAction matchId={detail.id} />
        )}
      </div>
      <div className="rule-dots-top mt-6 pt-5">
        <TrackerRow match={detail} />
      </div>
    </div>
  );
}
