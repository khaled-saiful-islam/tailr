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
  /** Section-sized title on an ink rule, for page-level folds. */
  large?: boolean;
  children: ReactNode;
  className?: string;
}

/** A fold on a hairline: secondary things stay one click away, not on the page. */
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
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={body}
          onClick={toggle}
          className={cn(
            "group flex w-full items-center justify-between gap-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalk",
            large
              ? "border-b-2 border-ink pb-3"
              : "border-t border-line py-3.5",
          )}
        >
          <span className="min-w-0">
            <span
              className={cn(
                "block group-hover:underline",
                large ? "type-heading" : "text-[1.0625rem] font-semibold",
              )}
            >
              {title}
            </span>
            {summary && (
              <span className="mt-0.5 block text-[0.875rem] text-ink-2">
                {summary}
              </span>
            )}
          </span>
          <ChevronDown
            className={cn(
              "size-5 shrink-0 text-ink-2 transition-transform duration-200",
              open && "rotate-180",
            )}
            aria-hidden
          />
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
