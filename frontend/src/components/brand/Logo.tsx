import { Misregistered } from "@/components/riso/Misregistered";
import { cn } from "@/lib/cn";

const T_GLYPH = "M7 8h26v7.5h-9.2V34h-7.6V15.5H7z";

/**
 * The Tailr mark: a "T" printed twice, teal then pink, a little off register so the
 * overlap prints navy. Used where the wordmark won't fit (the loading screen, the tab).
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={cn("size-8", className)}>
      <g style={{ isolation: "isolate" }}>
        <path d={T_GLYPH} className="fill-teal" />
        <path
          d={T_GLYPH}
          transform="translate(2.2 1.6)"
          className="fill-pink"
          style={{ mixBlendMode: "var(--blend)" as "multiply" }}
        />
      </g>
    </svg>
  );
}

/** The wordmark: "Tailr" in condensed display type, teal and pink off register. */
export function Logo({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  if (compact) return <LogoMark className={className} />;
  return (
    <Misregistered
      text="Tailr"
      className={cn("text-[2.375rem] font-[800] leading-none", className)}
    />
  );
}
