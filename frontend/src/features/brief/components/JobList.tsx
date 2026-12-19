import { ArrowRight, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import type { Match } from "../api";
import { splitAtBar } from "../format";
import { JobRow } from "./JobRow";
import { RuleHeading } from "./marks";

/** Above this many, the jobs below the minimum match start folded away. */
const FOLD_AFTER = 5;

function Rows({ items }: { items: Match[] }) {
  return (
    <ul>
      {items.map((match) => (
        <JobRow key={match.id} match={match} />
      ))}
    </ul>
  );
}

/** The rows under the minimum: their own section on the teal rule, folded when many. */
function BelowBar({
  items,
  bar,
  afterGood,
}: {
  items: Match[];
  bar: number;
  afterGood: boolean;
}) {
  const [open, setOpen] = useState<boolean | null>(null);
  const showAll = open ?? (!afterGood || items.length <= FOLD_AFTER);
  return (
    <section aria-labelledby="below-bar" className={cn(afterGood && "mt-12")}>
      <RuleHeading
        id="below-bar"
        aside={
          <Link
            to="/preferences#minimum-match"
            className="inline-flex min-h-10 items-center gap-1.5 font-semibold no-underline hover:underline"
          >
            Change the minimum
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        }
      >
        {afterGood
          ? `Below your ${bar}% minimum`
          : `Closest to your ${bar}% minimum`}{" "}
        <span className="type-figure ml-1 text-[0.8em] text-ink-3">
          {items.length}
        </span>
      </RuleHeading>
      {showAll && <Rows items={items} />}
      {afterGood && items.length > FOLD_AFTER && (
        <button
          type="button"
          onClick={() => setOpen(!showAll)}
          aria-expanded={showAll}
          className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
        >
          {showAll ? "Fold these away" : `Show all ${items.length}`}
          <ChevronDown
            className={cn(
              "size-4 transition-transform",
              showAll && "rotate-180",
            )}
            aria-hidden
          />
        </button>
      )}
    </section>
  );
}

/**
 * Jobs at or above the minimum match first, best first. The rest follow in their own
 * section (folded when there are many). Hidden jobs are one plain list.
 */
export function JobList({
  items,
  bar,
  hidden,
}: {
  items: Match[];
  bar: number;
  hidden: boolean;
}) {
  const { good, other } = splitAtBar(items, bar);
  if (hidden) return <Rows items={[...good, ...other]} />;
  return (
    <>
      {good.length > 0 && <Rows items={good} />}
      {other.length > 0 && (
        <BelowBar items={other} bar={bar} afterGood={good.length > 0} />
      )}
    </>
  );
}
