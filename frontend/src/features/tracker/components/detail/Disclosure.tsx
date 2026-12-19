import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A section on a dotted rule that opens on demand, so secondary things stay out of the way. */
export function Disclosure({
  title,
  summary,
  defaultOpen = false,
  children,
}: {
  title: string;
  summary?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const body = useId();
  return (
    <section className="rule-dots">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={body}
          onClick={() => setOpen((value) => !value)}
          className="group flex w-full items-center justify-between gap-4 rounded-[2px] py-4 text-left"
        >
          <span className="min-w-0">
            <span className="block text-[1.125rem] font-semibold decoration-pink decoration-2 underline-offset-[0.25em] group-hover:underline">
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
              "size-5 shrink-0 text-ink-2 transition-transform",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </button>
      </h2>
      <div id={body} hidden={!open} className="pb-6 pt-1">
        {children}
      </div>
    </section>
  );
}
