import { Check, CircleDashed, Info } from "lucide-react";
import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";
import type { MatchDetail } from "../api";
import { RuleHeading } from "./marks";

type Insights = NonNullable<MatchDetail["insights"]>;
type Requirement = MatchDetail["requirements"][number];

/** The ad in a few lines, the facts people ask first, and anything worth knowing. */
export function InShort({ insights }: { insights: Insights }) {
  const facts = [
    insights.min_years !== null && {
      term: "Experience",
      value: `${insights.min_years}+ years`,
    },
    insights.education && { term: "Education", value: insights.education },
    insights.languages.length > 0 && {
      term: "Languages",
      value: insights.languages.join(", "),
    },
    insights.agency && { term: "Posted by", value: "A recruitment agency" },
  ].filter((fact): fact is { term: string; value: string } => Boolean(fact));

  return (
    <section aria-labelledby="summary-heading">
      <RuleHeading id="summary-heading">In short</RuleHeading>
      <p className="mt-4 max-w-[46rem] text-[1.125rem] leading-relaxed">
        {insights.summary}
      </p>
      {facts.length > 0 && (
        <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-4">
          {facts.map((fact) => (
            <div key={fact.term} className="min-w-[7rem]">
              <dt className="type-label text-ink-3">{fact.term}</dt>
              <dd className="mt-0.5 font-semibold">{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {insights.concerns.length > 0 && (
        <p className="panel-pink mt-6 flex max-w-[46rem] gap-2.5 px-4 py-3 text-[0.9375rem]">
          <Info className="mt-0.5 size-4 shrink-0 text-pink-deep" aria-hidden />
          <span>
            <span className="font-semibold">Worth knowing: </span>
            {insights.concerns.join(". ")}.
          </span>
        </p>
      )}
    </section>
  );
}

/** A dense teal halftone for a skill you have, an empty pink box for one you don't. */
const HAVE_DOTS = {
  "--ht-dot": "var(--teal)",
  "--ht-r": "1.35px",
  "--ht-p": "4.5px",
} as CSSProperties;

/** One small printed square per skill the ad asks for, so the share shows at a glance. */
function Coverage({ requirements }: { requirements: Requirement[] }) {
  const sorted = [...requirements].sort(
    (a, b) => Number(b.have) - Number(a.have),
  );
  return (
    <span aria-hidden className="flex flex-wrap gap-1">
      {sorted.map((item) => (
        <span
          key={item.skill}
          style={item.have ? HAVE_DOTS : undefined}
          className={cn(
            "block size-3.5 rounded-[1px]",
            item.have
              ? "halftone ink-speckle"
              : "shadow-[inset_0_0_0_1.5px_var(--pink)]",
          )}
        />
      ))}
    </span>
  );
}

function SkillList({
  title,
  items,
  have,
}: {
  title: string;
  items: Requirement[];
  have: boolean;
}) {
  if (items.length === 0) return null;
  const Mark = have ? Check : CircleDashed;
  return (
    <div>
      <h3 className="type-label text-ink-2">{title}</h3>
      <ul className="mt-3 flex flex-wrap gap-2">
        {items.map((item) => (
          <li
            key={item.skill}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[2px] px-2.5 pb-1 pt-[0.1875rem] text-[0.9375rem] font-semibold",
              have
                ? "shadow-[inset_0_0_0_1.75px_var(--teal-deep)]"
                : "shadow-[inset_0_0_0_1.75px_var(--pink)]",
            )}
          >
            <Mark
              className={cn(
                "size-3.5 shrink-0",
                have ? "text-teal-deep" : "text-pink-deep",
              )}
              strokeWidth={2.75}
              aria-hidden
            />
            {item.skill}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The skills the ad asks for, split plainly into the ones you have and the ones you don't. */
export function TheyAskFor({ requirements }: { requirements: Requirement[] }) {
  const have = requirements.filter((r) => r.have);
  const missing = requirements.filter((r) => !r.have);
  return (
    <section aria-labelledby="asks-heading">
      <RuleHeading
        id="asks-heading"
        aside={
          <span className="flex items-center gap-3 text-[0.9375rem] text-ink-2">
            <Coverage requirements={requirements} />
            {have.length} of {requirements.length} in your profile
          </span>
        }
      >
        What they ask for
      </RuleHeading>
      <div className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        <SkillList title="In your profile" items={have} have />
        <SkillList title="Not in your profile" items={missing} have={false} />
      </div>
    </section>
  );
}
