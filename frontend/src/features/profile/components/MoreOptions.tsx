import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Settings most people never change, folded away until asked for. The button says what's
 * inside, so nothing is hidden by surprise. It sits on a dotted rule, like a row.
 */
export function MoreOptions({
  label = "More options",
  hint,
  children,
  className,
}: {
  label?: string;
  /** What's inside, in a few words. */
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <div className={cn("rule-dots-top", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={bodyId}
        className="group flex min-h-11 w-full flex-wrap items-baseline gap-x-3 gap-y-0.5 py-4 text-left"
      >
        <span className="inline-flex items-center gap-2 font-semibold underline decoration-pink decoration-2 underline-offset-[0.3em] group-hover:decoration-teal">
          <ChevronDown
            className={cn(
              "size-4 self-center text-ink-2 transition-transform duration-200 motion-reduce:transition-none",
              open && "rotate-180",
            )}
            aria-hidden
          />
          {open ? `Hide ${label.toLowerCase()}` : label}
        </span>
        {hint && !open && (
          <span className="text-[0.875rem] text-ink-2">{hint}</span>
        )}
      </button>
      {open && (
        <div id={bodyId} className="flex flex-col gap-12 pb-4 pt-4">
          {children}
        </div>
      )}
    </div>
  );
}
