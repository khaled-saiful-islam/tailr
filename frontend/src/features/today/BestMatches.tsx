import { Link } from "react-router";
import { FitTape } from "@/components/ui/FitTape";
import { fitLabel, fitLevel } from "@/components/ui/fit";
import type { Match } from "@/features/brief/api";

/** "86% match" as a compact figure, for places too small for the tape. */
export function MatchBadge({ score }: { score: number }) {
  const level = fitLevel(score);
  return (
    <span className="inline-flex shrink-0 items-baseline gap-1 text-[0.8125rem] font-semibold text-ink-2">
      <span className="type-figure text-[1.0625rem] text-ink">{score}%</span>{" "}
      match
      <span className="sr-only">, {fitLabel[level].toLowerCase()}</span>
    </span>
  );
}

function place(match: Match): string {
  const { company, location } = match.job;
  return [company, location].filter(Boolean).join(" · ");
}

/** The best jobs from the latest search, each measured by the tape and linked to its page. */
export function BestMatches({
  matches,
  total,
  shown = 4,
  className,
}: {
  matches: Match[];
  total: number;
  shown?: number;
  className?: string;
}) {
  const top = matches.slice(0, shown);
  return (
    <section aria-labelledby="best-heading" className={className}>
      <h2
        id="best-heading"
        className="type-heading flex items-baseline gap-2.5 border-b-2 border-ink pb-3"
      >
        Best matches
        <Link
          to="/jobs"
          className="ml-auto text-[0.9375rem] font-semibold text-chalk hover:underline"
        >
          {total > top.length ? `All ${total} jobs` : "Your Jobs page"}
        </Link>
      </h2>
      <ul>
        {top.map((match) => (
          <li key={match.id} className="border-b border-line">
            <Link
              to={`/jobs/${match.id}`}
              className="group block py-4 transition-colors hover:bg-surface-2/60 sm:px-2"
            >
              <span className="flex items-baseline gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-snug group-hover:underline">
                    {match.job.title}
                    {match.status === "new" && (
                      <span className="type-tab ml-2 align-[0.1em] text-[var(--hue-jobs-text)]">
                        New
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-[0.875rem] text-ink-2">
                    {place(match)}
                  </span>
                </span>
                <span aria-hidden className="type-figure text-2xl leading-none">
                  {match.score}%
                </span>
              </span>
              <FitTape
                score={match.score}
                size="row"
                animated={false}
                className="mt-2.5"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
