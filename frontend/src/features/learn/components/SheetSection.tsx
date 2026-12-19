import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A part of an explainer: its heading under a teal rule, then the content. */
export function SheetSection({
  title,
  aside,
  children,
  className,
}: {
  title: string;
  /** A short line beside the heading. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn("mt-12", className)}>
      <div className="rule-top flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2
          id={headingId}
          className="font-display text-[1.625rem] font-[750] leading-none [font-stretch:75%]"
        >
          {title}
        </h2>
        {aside}
      </div>
      <div className="mt-3.5">{children}</div>
    </section>
  );
}
