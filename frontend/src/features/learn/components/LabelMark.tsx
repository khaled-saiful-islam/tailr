import { cn } from "@/lib/cn";
import { LABEL_ICONS } from "../labels";
import type { Label } from "../types";
import { LABEL_WORDS } from "../words";

/**
 * A post's label hanging from its coloured rule: the label's tint, its ink and its sign.
 * Put it inside an element with `data-mark={label}`, or pass `own` to set the tone here.
 */
export function LabelMark({
  label,
  own = false,
  className,
}: {
  label: Label;
  /** Set the label's tone on the mark itself (when no parent sets it). */
  own?: boolean;
  className?: string;
}) {
  const Icon = LABEL_ICONS[label];
  return (
    <span
      data-mark={own ? label : undefined}
      className={cn("hang-tab type-tab", className)}
    >
      <Icon className="size-3.5 shrink-0" strokeWidth={2.25} aria-hidden />
      {LABEL_WORDS[label]}
    </span>
  );
}
