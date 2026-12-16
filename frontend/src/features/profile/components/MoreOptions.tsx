import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Settings most people never change, folded away until asked for. The button says what's
 * inside, so nothing is hidden by surprise.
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
    <div className={cn("border-t border-line", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={bodyId}
        className="group flex w-full flex-wrap items-baseline gap-x-3 gap-y-0.5 py-4 text-left"
      >
        <span className="inline-flex items-center gap-2 font-semibold group-hover:underline">
          <ChevronDown
            className={cn(
              "size-4 self-center text-ink-3 transition-transform duration-200 motion-reduce:transition-none",
              open && "rotate-180",
            )}
            aria-hidden
          />
          {open ? `Hide ${label.toLowerCase()}` : label}
        </span>
        {hint && !open && (
          <span className="text-[0.875rem] text-ink-3">{hint}</span>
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
