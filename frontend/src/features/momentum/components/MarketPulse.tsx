import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { usePulse, type Pulse } from "../api";
import {
  CompaniesHiring,
  PayRange,
  SkillDemand,
  WorkModes,
} from "./PulseParts";

function range(since: string): string {
  const format = new Intl.DateTimeFormat("en-MY", {
    day: "numeric",
    month: "short",
  });
  return `${format.format(new Date(`${since}T12:00:00`))} to ${format.format(new Date())}`;
}

function summary(pulse: Pulse): string {
  const good =
    pulse.good_fit > 0
      ? ` ${pulse.good_fit} of them match you 70% or more.`
      : "";
  return `From the ${pulse.jobs} jobs Tailr found for you in the last 7 days.${good}`;
}

/** What employers ask for and pay this week, from the jobs Tailr found for you. Flat, on rules. */
export function MarketPulse() {
  const pulse = usePulse();
  const [shown, setShown] = useState<boolean | null>(null);
  if (!pulse.data) return null;
  const data = pulse.data;
  // Folded until you ask: the tape leads the Jobs page.
  const open = shown ?? false;

  return (
    <section aria-labelledby="pulse-heading">
      <h2
        id="pulse-heading"
        className="rule-top type-heading flex flex-wrap items-baseline gap-x-4 gap-y-1"
      >
        What employers ask for
        <span className="ml-auto font-sans text-[0.875rem] font-normal text-ink-2">
          {range(data.since)}
        </span>
      </h2>
      {data.ready ? (
        <>
          <p className="mt-4 max-w-[44rem] text-ink-2">
            The skills these jobs ask for, what they pay and who's hiring.{" "}
            {summary(data)}
          </p>
          <button
            type="button"
            onClick={() => setShown(!open)}
            aria-expanded={open}
            aria-controls="pulse-details"
            className="group mt-2 inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold text-ink"
          >
            <span className="underline decoration-pink decoration-2 underline-offset-[0.3em] group-hover:decoration-teal">
              {open ? "Hide the details" : "Show the details"}
            </span>
            <ChevronDown
              className={cn(
                "size-4 transition-transform",
                open && "rotate-180",
              )}
              aria-hidden
            />
          </button>
          {open && (
            <div id="pulse-details">
              <Ready pulse={data} />
            </div>
          )}
        </>
      ) : (
        <NotYet jobs={data.jobs} />
      )}
    </section>
  );
}

function NotYet({ jobs }: { jobs: number }) {
  return (
    <p className="mt-4 max-w-[44rem] text-ink-2">
      This fills in once Tailr has found a few jobs for you this week
      {jobs > 0 ? ` (${jobs} so far)` : ""}: the skills they ask for, what they
      pay, and who's hiring.
    </p>
  );
}

function Ready({ pulse }: { pulse: Pulse }) {
  return (
    <div className="mt-4 grid gap-x-12 gap-y-8 pb-1 lg:grid-cols-2">
      <SkillDemand skills={pulse.skills ?? []} />
      <div className="flex flex-col gap-8">
        <PayRange
          pay={pulse.pay ?? null}
          minimum={pulse.your_minimum ?? null}
        />
        <WorkModes modes={pulse.modes ?? {}} total={pulse.jobs} />
        <CompaniesHiring companies={pulse.companies ?? []} />
      </div>
    </div>
  );
}
