import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * One section of a working page, ruled off like a folder divider: a heading on a heavy
 * ink rule, an optional line under it, then the content on hairlines. No card around it.
 */
export function Section({
  id,
  title,
  description,
  actions,
  children,
  className,
}: {
  id?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const headingId = useId();
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn("scroll-mt-24", className)}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b-2 border-ink pb-3">
        <h2 id={headingId} className="type-heading">
          {title}
        </h2>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
      {description ? (
        <p className="mt-3 max-w-[44rem] text-[0.9375rem] text-ink-2">
          {description}
        </p>
      ) : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}
