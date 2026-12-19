import { cn } from "@/lib/cn";
import { LABEL_ICONS } from "../labels";
import { showingLine } from "../sections";
import type { Label, Post } from "../types";
import { LABEL_ORDER, LABEL_WORDS } from "../words";

/** A round chip: outlined, printed solid black once picked. */
const chip =
  "press inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full py-1.5 pl-2.5 pr-3.5 text-[0.90625rem] font-semibold transition-colors";

/**
 * Today's labels as filters: All, then each of the five with how many posts carry it.
 * Pressing one shows only its posts; pressing it again (or All) shows everything. A label
 * no post carries today can't be pressed.
 */
export function LabelFilter({
  posts,
  shown,
  active,
  onChange,
}: {
  posts: Post[];
  /** The posts the list shows now, for the line on the right. */
  shown: Post[];
  active: Label | null;
  onChange: (label: Label | null) => void;
}) {
  const item = (label: Label | null, words: string, count: number) => {
    const on = active === label;
    const empty = count === 0;
    const Icon = label ? LABEL_ICONS[label] : null;
    return (
      <button
        key={label ?? "all"}
        type="button"
        aria-pressed={on}
        disabled={empty}
        onClick={() => onChange(on || label === null ? null : label)}
        className={cn(
          chip,
          !label && "pl-3.5",
          on
            ? "bg-ink text-paper"
            : empty
              ? "text-ink-3 shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--ink-3)_55%,transparent)]"
              : "text-ink shadow-[inset_0_0_0_1.5px_var(--ink-3)] hover:bg-pink-tint",
        )}
      >
        {Icon && label && (
          <span
            aria-hidden
            data-mark={label}
            className={cn(
              "grid size-5 shrink-0 place-items-center rounded-[2px] bg-[var(--label-bg)] text-[var(--label-fg)] shadow-[inset_0_0_0_1.5px_var(--label-edge)]",
              empty && "opacity-60",
            )}
          >
            <Icon className="size-3" strokeWidth={2.5} />
          </span>
        )}
        {words}
        <span
          className={cn(
            "font-semibold tabular-nums",
            on ? "text-paper" : "text-ink-3",
          )}
        >
          {count}
        </span>
      </button>
    );
  };

  return (
    <div className="flex items-center gap-2 overflow-x-auto py-3.5 [scrollbar-width:none] max-md:-mx-4 max-md:px-4 md:flex-wrap md:overflow-visible">
      <div
        role="group"
        aria-label="Filter by label"
        className="flex items-center gap-2 md:flex-wrap"
      >
        <span
          aria-hidden
          className="mr-1 hidden text-[0.875rem] font-semibold text-ink-2 md:inline"
        >
          Label
        </span>
        {item(null, "All", posts.length)}
        {LABEL_ORDER.map((label) =>
          item(
            label,
            LABEL_WORDS[label],
            posts.filter((post) => post.label === label).length,
          ),
        )}
      </div>
      <p
        aria-live="polite"
        className="ml-auto hidden shrink-0 pl-3 text-[0.875rem] text-ink-3 md:block"
      >
        {showingLine(shown)}
      </p>
    </div>
  );
}
