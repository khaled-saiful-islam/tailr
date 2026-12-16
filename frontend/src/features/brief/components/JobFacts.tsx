import { Check, CircleDashed, Info } from "lucide-react";
import type { MatchDetail } from "../api";

type Insights = NonNullable<MatchDetail["insights"]>;
type Requirement = MatchDetail["requirements"][number];

const sectionHeading = "type-heading border-b-2 border-ink pb-3";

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
      <h2 id="summary-heading" className={sectionHeading}>
        In short
      </h2>
      <p className="mt-4 max-w-[46rem] text-[1.0625rem] leading-relaxed">
        {insights.summary}
      </p>
      {facts.length > 0 && (
        <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-3 text-[0.9375rem]">
          {facts.map((fact) => (
            <div key={fact.term}>
              <dt className="text-ink-3">{fact.term}</dt>
              <dd className="font-medium">{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {insights.concerns.length > 0 && (
        <p className="mt-5 flex max-w-[46rem] gap-2.5 text-[0.9375rem]">
          <Info className="mt-0.5 size-4 shrink-0 text-ink-2" aria-hidden />
          <span>
            <span className="font-semibold">Worth knowing: </span>
            {insights.concerns.join(". ")}.
          </span>
        </p>
      )}
    </section>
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
      <ul className="mt-2.5 flex flex-col gap-1.5">
        {items.map((item) => (
          <li key={item.skill} className="flex items-start gap-2.5">
            <Mark
              className={
                have
                  ? "mt-1 size-4 shrink-0 text-fit-strong"
                  : "mt-1 size-4 shrink-0 text-fit-stretch"
              }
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
      <h2
        id="asks-heading"
        className={`${sectionHeading} flex flex-wrap items-baseline gap-x-3 gap-y-1`}
      >
        What they ask for
        <span className="ml-auto text-[0.9375rem] font-normal text-ink-2">
          {have.length} of {requirements.length} in your profile
        </span>
      </h2>
      <div className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        <SkillList title="In your profile" items={have} have />
        <SkillList title="Not in your profile" items={missing} have={false} />
      </div>
    </section>
  );
}
