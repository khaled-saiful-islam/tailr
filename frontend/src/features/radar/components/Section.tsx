import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { CompleteSettings } from "../api";

export interface SectionProps {
  settings: CompleteSettings;
  set: (patch: Partial<CompleteSettings>) => void;
}

/**
 * A settings group under a rule, not in a box. Main groups open under the 3px teal rule
 * with a section heading; groups under "More options" sit on a dotted rule.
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
          sub ? "rule-dots-top pt-5" : "rule-top",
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
            sub ? "mt-1" : "mt-2",
          )}
        >
          {description}
        </p>
      ) : null}
      <div className={sub ? "mt-4" : "mt-5"}>{children}</div>
    </section>
  );
}
