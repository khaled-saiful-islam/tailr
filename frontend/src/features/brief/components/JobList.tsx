import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import type { Match } from "../api";
import { splitAtBar } from "../format";
import { JobRow } from "./JobRow";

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

/**
 * Jobs at or above the minimum match first, best first. The rest follow under a quiet
 * divider (folded when there are many). Hidden jobs are one plain list.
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
  const [open, setOpen] = useState<boolean | null>(null);
  const showOther = open ?? (good.length === 0 || other.length <= FOLD_AFTER);

  if (hidden) return <Rows items={[...good, ...other]} />;

  return (
    <>
      {good.length > 0 && <Rows items={good} />}
      {other.length > 0 && (
        <section
          aria-labelledby="below-bar"
          className={cn(good.length && "mt-10")}
        >
          <h2
            id="below-bar"
            className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-b border-line-strong pb-2"
          >
            <span className="text-[1.0625rem] font-semibold">
              {good.length
                ? `Below your ${bar}% minimum`
                : `Closest to your ${bar}% minimum`}
            </span>
            <span className="type-figure text-base text-ink-3">
              {other.length}
            </span>
            <Link
              to="/preferences#minimum-match"
              className="ml-auto text-[0.875rem] font-semibold text-chalk hover:underline"
            >
              Change the minimum
            </Link>
          </h2>
          {showOther && <Rows items={other} />}
          {good.length > 0 && other.length > FOLD_AFTER && (
            <button
              type="button"
              onClick={() => setOpen(!showOther)}
              aria-expanded={showOther}
              className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-[0.9375rem] font-semibold text-chalk hover:underline"
            >
              {showOther ? "Fold these away" : `Show all ${other.length}`}
              <ChevronDown
                className={cn(
                  "size-4 transition-transform",
                  showOther && "rotate-180",
                )}
                aria-hidden
              />
            </button>
          )}
        </section>
      )}
    </>
  );
}
