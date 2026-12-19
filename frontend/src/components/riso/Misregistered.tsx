import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

interface MisregisteredProps {
  /** The words, printed twice: once in teal, once in pink slightly off register. */
  text: string;
  className?: string;
  /** How far the pink plate slips, in em (defaults 0.05 across, 0.035 down). */
  offset?: { x: number; y: number };
}

/**
 * Display type printed in two inks that didn't quite line up: the Tailr wordmark and
 * the big date numeral. Decoration for display sizes only, never for body text.
 * The pink copy is drawn by CSS, so screen readers hear the words once.
 */
export function Misregistered({ text, className, offset }: MisregisteredProps) {
  const style = offset
    ? ({ "--mx": `${offset.x}em`, "--my": `${offset.y}em` } as CSSProperties)
    : undefined;
  return (
    <span
      data-text={text}
      style={style}
      className={cn("misreg font-display [font-stretch:75%]", className)}
    >
      {text}
    </span>
  );
}
