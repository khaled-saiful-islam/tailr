import { FitTape } from "@/components/ui/FitTape";
import { cn } from "@/lib/cn";

/** Where a label under the marker sits, so it never runs off either end. */
function alignAt(bar: number): string {
  if (bar <= 20) return "translate-x-0";
  if (bar >= 80) return "-translate-x-full text-right";
  return "-translate-x-1/2 text-center";
}

/**
 * The match tape with your minimum marked on it: a black rule through the tape and its
 * figure underneath. With no score it prints as an empty scale, a key to read rows by.
 */
export function MinimumScale({
  score,
  bar,
  className,
}: {
  score?: number;
  bar: number;
  className?: string;
}) {
  const scale = score === undefined;
  return (
    <div className={className}>
      <div className="relative" aria-hidden={scale || undefined}>
        <FitTape score={score ?? 0} size="row" />
        <span
          aria-hidden
          className="absolute -bottom-1.5 -top-1.5 w-[2.5px] -translate-x-1/2 bg-ink"
          style={{ left: `${bar}%` }}
        />
      </div>
      <p className="relative mt-2.5 h-5 text-[0.8125rem] leading-5">
        {scale && bar >= 25 && (
          <span aria-hidden className="absolute left-0 text-ink-3">
            0%
          </span>
        )}
        <span
          className={cn(
            "absolute whitespace-nowrap font-semibold text-ink",
            alignAt(bar),
          )}
          style={{ left: `${bar}%` }}
        >
          Your minimum: {bar}%
        </span>
        {scale && bar <= 75 && (
          <span aria-hidden className="absolute right-0 text-ink-3">
            100%
          </span>
        )}
      </p>
    </div>
  );
}
