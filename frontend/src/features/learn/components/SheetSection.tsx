import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A part of an explainer or lab: its heading on an ink rule, then the content. */
export function SheetSection({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn("mt-9", className)}>
      <h2
        id={headingId}
        className="border-b-2 border-ink pb-2 text-[1.125rem] font-bold leading-snug"
      >
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}
