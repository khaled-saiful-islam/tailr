import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

/**
 * One of Home's sections: a heading under the speckled teal rule, an optional count on a
 * pink sticker, and a link to the page it summarises.
 */
export function HomeSection({
  id,
  title,
  count,
  more,
  className,
  children,
}: {
  id: string;
  title: string;
  count?: number;
  more?: { to: string; label: string };
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={cn("min-w-0", className)}>
      <div className="rule-top mb-0.5 flex min-h-[3.75rem] flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={id} className="type-heading">
          {title}
        </h2>
        {count !== undefined && count > 0 && (
          <span className="sticker" aria-hidden>
            {count}
          </span>
        )}
        {more && (
          <Link
            to={more.to}
            className="ml-auto inline-flex min-h-11 items-center gap-1.5 text-[0.875rem] font-semibold no-underline hover:underline"
          >
            {more.label}
            <ArrowRight className="size-[18px]" aria-hidden />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** Printed while a section's data loads: grey bars where the rows will be. */
export function RowsLoading({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="mt-3 grid gap-4">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="rule-dots grid gap-2 pb-4">
          <span className="block h-4 w-3/5 rounded-[2px] bg-surface-2" />
          <span className="block h-3.5 w-4/5 rounded-[2px] bg-surface-2" />
        </div>
      ))}
    </div>
  );
}

/** When a section's data couldn't load: say so, and offer to try again. */
export function SectionError({
  what,
  onRetry,
}: {
  what: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="mt-3 grid justify-items-start gap-1 py-2">
      <p className="text-[0.9375rem] text-ink-2">
        Tailr couldn't load {what}. Check your connection, then try again.
      </p>
      <Button variant="link" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
