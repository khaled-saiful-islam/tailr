import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

/** A small "Read" with a check, for a post they've read. */
export function ReadMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-ink-3",
        className,
      )}
    >
      <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
      Read
    </span>
  );
}
