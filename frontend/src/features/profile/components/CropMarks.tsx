import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

const LENGTH = 14;
const GAP = 5;
const OUT = -(LENGTH + GAP);

/** Two short rules per corner, each in line with an edge and clear of the sheet. */
const MARKS: CSSProperties[] = [
  // Top left
  { left: OUT, top: 0, width: LENGTH, height: 1.25 },
  { left: 0, top: OUT, width: 1.25, height: LENGTH },
  // Top right
  { right: OUT, top: 0, width: LENGTH, height: 1.25 },
  { right: 0, top: OUT, width: 1.25, height: LENGTH },
  // Bottom left
  { left: OUT, bottom: 0, width: LENGTH, height: 1.25 },
  { left: 0, bottom: OUT, width: 1.25, height: LENGTH },
  // Bottom right
  { right: OUT, bottom: 0, width: LENGTH, height: 1.25 },
  { right: 0, bottom: OUT, width: 1.25, height: LENGTH },
];

/**
 * Printer's crop marks at the four corners of a sheet: the proof of a page before it's
 * trimmed. Put them inside a relatively positioned box with room around it. Decoration;
 * hidden on phones, where the page gutter has no room for them.
 */
export function CropMarks({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("pointer-events-none hidden md:block", className)}
    >
      {MARKS.map((style, index) => (
        <span key={index} className="absolute bg-teal" style={style} />
      ))}
    </span>
  );
}
