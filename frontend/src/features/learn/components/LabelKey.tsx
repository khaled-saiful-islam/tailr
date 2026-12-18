import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { LABEL_ICONS, labelCounts } from "../labels";
import type { Label, Post } from "../types";
import { LABEL_WORDS } from "../words";

/**
 * Today's mix: what each colour means and how many posts carry it. Pressing a label shows
 * only those posts; pressing it again (or "All") shows everything. A column beside the
 * list on wide screens, a row of keys above it elsewhere.
 */
export function LabelKey({
  posts,
  active,
  onChange,
  layout,
  className,
}: {
  posts: Post[];
  active: Label | null;
  onChange: (label: Label | null) => void;
  layout: "column" | "row";
  className?: string;
}) {
  const counts = labelCounts(posts);
  if (counts.length < 2) return null;
  const column = layout === "column";

  const item = (
    label: Label | null,
    words: string,
    count: number,
  ): ReactNode => {
    const on = active === label;
    const Icon = label ? LABEL_ICONS[label] : null;
    return (
      <li key={label ?? "all"} data-mark={label ?? undefined}>
        <button
          type="button"
          aria-pressed={on}
          onClick={() => onChange(on || label === null ? null : label)}
          className={cn(
            "press flex w-full items-center gap-2.5 rounded-[5px] text-left font-semibold transition-colors",
            column ? "min-h-10 px-3" : "min-h-9 px-2.5 text-[0.875rem]",
            on
              ? label
                ? "bg-[var(--mark-soft)] text-[var(--mark)]"
                : "bg-ink text-canvas"
              : "text-ink-2 hover:bg-surface-2 hover:text-ink",
          )}
        >
          {Icon ? (
            <Icon
              className="size-4 shrink-0 text-[var(--mark)]"
              strokeWidth={2.25}
              aria-hidden
            />
          ) : column ? (
            <span aria-hidden className="size-4 shrink-0" />
          ) : null}
          <span className="min-w-0 flex-1">{words}</span>
          <span className="type-figure text-[0.875rem]">{count}</span>
        </button>
      </li>
    );
  };

  return (
    <nav aria-label="Today's mix" className={className}>
      {column && (
        <h2 className="border-b-2 border-ink pb-2 text-[1.0625rem] font-bold">
          Today's mix
        </h2>
      )}
      <ul
        className={cn(
          column ? "mt-2 flex flex-col gap-0.5" : "flex flex-wrap gap-1.5",
        )}
      >
        {item(null, "All", posts.length)}
        {counts.map(([label, count]) => item(label, LABEL_WORDS[label], count))}
      </ul>
    </nav>
  );
}
