import { ArrowLeft } from "lucide-react";
import { FILTERS, type Tab } from "../filters";

/** Where the filter row sits: between a 3px teal rule and a hairline of the same ink. */
const bar =
  "rule-top flex flex-wrap items-center gap-x-2 gap-y-3 border-b border-teal pb-3.5";

/**
 * Round chips, like Learn's: the one you're showing prints solid black, so the state
 * never rests on colour alone.
 */
export function FilterBar({
  tab,
  onChange,
  countFor,
}: {
  tab: Tab;
  onChange: (tab: Tab) => void;
  countFor: (tab: Tab) => number;
}) {
  return (
    <div className={bar}>
      <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            aria-pressed={tab === item.key}
            onClick={() => onChange(item.key)}
            className="group inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-1.5 text-[0.90625rem] font-semibold shadow-[inset_0_0_0_1.5px_var(--ink-3)] transition-colors duration-150 [&:not([aria-pressed=true]):hover]:bg-pink-tint aria-pressed:bg-ink aria-pressed:text-paper aria-pressed:shadow-none"
          >
            {item.label}
            <span className="tabular-nums text-ink-3 group-aria-pressed:text-paper">
              {countFor(item.key)}
            </span>
          </button>
        ))}
      </div>
      <p className="ml-auto text-[0.875rem] text-ink-3">Best match first</p>
    </div>
  );
}

/** In place of the filters while you look at the jobs you hid. */
export function HiddenBar({ onBack }: { onBack: () => void }) {
  return (
    <div className={bar}>
      <h2 id="jobs-list" className="type-heading mr-auto">
        Hidden jobs
      </h2>
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-10 items-center gap-1.5 font-semibold underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to all jobs
      </button>
    </div>
  );
}
