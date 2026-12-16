import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { CompleteSettings } from "../api";

export interface SectionProps {
  settings: CompleteSettings;
  set: (patch: Partial<CompleteSettings>) => void;
}

/**
 * A settings group on a rule, not in a box. Main groups sit on the ink rule; groups under
 * "More options" are smaller, on a hairline.
 */
export function Section({
  id,
  title,
  description,
  actions,
  sub = false,
  children,
  className,
}: {
  id?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  sub?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const headingId = useId();
  const Heading = sub ? "h3" : "h2";
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn("scroll-mt-24", className)}
    >
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-x-4 gap-y-2",
          sub ? "border-t border-line pt-5" : "border-b-2 border-ink pb-3",
        )}
      >
        <Heading
          id={headingId}
          className={sub ? "text-[1.0625rem] font-semibold" : "type-heading"}
        >
          {title}
        </Heading>
        {actions}
      </div>
      {description ? (
        <p
          className={cn(
            "max-w-[40rem] text-[0.9375rem] text-ink-2",
            sub ? "mt-1" : "mt-3",
          )}
        >
          {description}
        </p>
      ) : null}
      <div className={sub ? "mt-4" : "mt-5"}>{children}</div>
    </section>
  );
}
