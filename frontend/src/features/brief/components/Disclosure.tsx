import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface DisclosureProps {
  title: string;
  /** A muted line under the title, e.g. what's inside. */
  summary?: ReactNode;
  /** Pass both to control it from outside; otherwise it keeps its own state. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultOpen?: boolean;
  /** Section-sized title on the teal rule, for page-level folds. */
  large?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * A fold: secondary things stay one click away, not on the page. Page-level folds open
 * under the 3px teal rule like any section; small ones sit on a dotted rule.
 */
export function Disclosure({
  title,
  summary,
  open: controlled,
  onOpenChange,
  defaultOpen = false,
  large = false,
  children,
  className,
}: DisclosureProps) {
  const [own, setOwn] = useState(defaultOpen);
  const open = controlled ?? own;
  const toggle = () => {
    const next = !open;
    setOwn(next);
    onOpenChange?.(next);
  };
  const body = useId();

  return (
    <section className={className}>
      <h2 className={large ? "rule-top" : "rule-dots-top"}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={body}
          onClick={toggle}
          className={cn(
            "group flex w-full items-center justify-between gap-4 rounded-[2px] text-left",
            large ? "min-h-12" : "py-3.5",
          )}
        >
          <span className="min-w-0">
            <span
              className={cn(
                "block decoration-pink decoration-2 underline-offset-[0.2em] group-hover:underline",
                large ? "type-heading" : "text-[1.0625rem] font-semibold",
              )}
            >
              {title}
            </span>
            {summary && (
              <span className="mt-1 block text-[0.9375rem] text-ink-2">
                {summary}
              </span>
            )}
          </span>
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-full text-ink transition-colors group-hover:bg-teal-tint"
          >
            <ChevronDown
              className={cn(
                "size-5 transition-transform duration-200",
                open && "rotate-180",
              )}
            />
          </span>
        </button>
      </h2>
      {open && (
        <div id={body} className={large ? "pt-6" : "pb-5 pt-1"}>
          {children}
        </div>
      )}
    </section>
  );
}
