import { cn } from "@/lib/cn";

/**
 * The Tailr mark: an index tab cut from measuring tape, its ticks along the lower edge
 * and a "T" set in the middle. Tape yellow in every theme, so it reads on the blue rail,
 * on the page and in dark.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={cn("size-8", className)}>
      <path d="M4 12a8 8 0 0 1 8-8h16a8 8 0 0 1 8 8v24H4z" fill="#f2c230" />
      <path
        d="M8 36v-5M13 36v-3M18 36v-5M23 36v-3M28 36v-5M33 36v-3"
        stroke="#1d1700"
        strokeWidth="1.4"
      />
      <path
        d="M12.5 12.5h15M20 12.5v12"
        stroke="#1d1700"
        strokeWidth="4"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function Logo({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <span
      className={cn("inline-flex items-center gap-2.5 text-ink", className)}
    >
      <LogoMark />
      {!compact && (
        <span className="text-[1.625rem] font-[820] leading-none tracking-[-0.02em] [font-stretch:80%]">
          Tailr
        </span>
      )}
    </span>
  );
}
