import { cn } from "@/lib/cn";
import { LABEL_ICONS } from "../labels";
import type { Label } from "../types";
import { LABEL_WORDS } from "../words";

/**
 * A post's label printed as a chip in its own inks (filled pink, filled teal, or an
 * outline), always with its sign so colour is never the only cue. A read post's label
 * goes quiet: an outline in the lightest ink.
 */
export function LabelChip({
  label,
  quiet = false,
  className,
}: {
  label: Label;
  quiet?: boolean;
  className?: string;
}) {
  const Icon = LABEL_ICONS[label];
  return (
    <span
      data-mark={quiet ? undefined : label}
      className={cn(
        "label-chip",
        quiet && "[--label-edge:var(--ink-3)] [--label-fg:var(--ink-3)]",
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" strokeWidth={2.25} aria-hidden />
      {LABEL_WORDS[label]}
    </span>
  );
}
