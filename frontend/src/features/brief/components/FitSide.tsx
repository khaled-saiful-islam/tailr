import { useState } from "react";
import { MATCH_MEANING } from "@/components/ui/fit";
import { FitTape } from "@/components/ui/FitTape";
import { cn } from "@/lib/cn";
import { TailorAction } from "@/features/kits/components/TailorAction";
import type { MatchDetail } from "../api";
import { Disclosure } from "./Disclosure";
import { TrackerRow } from "./TrackerRow";
import { WhyThisMatch } from "./WhyThisMatch";

/**
 * The job page's side column: the match on the tape, the one thing to do next, and where
 * the job stands. The reasoning folds under "Why this match". It stays in view while you
 * read, until the fold opens and it grows taller than the screen.
 */
export function FitSide({ detail }: { detail: MatchDetail }) {
  const [why, setWhy] = useState(false);
  return (
    <div className={cn(!why && "lg:sticky lg:top-8")}>
      <section aria-labelledby="fit-heading">
        <h2 id="fit-heading" className="sr-only">
          How well you match
        </h2>
        <FitTape score={detail.score} size="lg" />
        <p className="mt-2 text-[0.875rem] text-ink-3">{MATCH_MEANING}</p>
      </section>
      <div className="mt-6">
        <TailorAction matchId={detail.id} />
      </div>
      <div className="mt-5 border-t border-line pt-4">
        <TrackerRow match={detail} />
      </div>
      <Disclosure
        title="Why this match"
        open={why}
        onOpenChange={setWhy}
        className="mt-5"
      >
        <WhyThisMatch detail={detail} />
      </Disclosure>
    </div>
  );
}
