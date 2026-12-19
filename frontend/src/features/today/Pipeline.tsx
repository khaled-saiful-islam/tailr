import { AddJobDialog } from "@/features/kits/components/AddJobDialog";
import type { Application } from "@/features/tracker/api";
import { StageHalftone } from "@/features/tracker/components/StageHalftone";
import { PATH, STAGE_LABEL, type Stage } from "@/features/tracker/stages";
import { cn } from "@/lib/cn";
import { HomeSection, RowsLoading, SectionError } from "./HomeSection";

/** A new account sees the first four stages, so the way forward is clear. */
const FIRST_STAGES: Stage[] = ["saved", "preparing", "applied", "interview"];
const NAMED = 3;

/** "Rimbun Retail, Kancil Insurance", "A, B, C and 2 more". */
function companies(apps: Application[]): string {
  const names = apps.map((app) => app.job.company);
  if (names.length <= NAMED) return names.join(", ");
  return `${names.slice(0, NAMED).join(", ")} and ${names.length - NAMED} more`;
}

function StageRow({ stage, apps }: { stage: Stage; apps: Application[] }) {
  const count = apps.length;
  return (
    <li className="rule-dots grid grid-cols-[minmax(0,1fr)_108px_30px] items-center gap-4 pb-2.5 pt-[9px]">
      <span className="min-w-0">
        <span className="block text-[0.9375rem] font-semibold leading-[1.25]">
          {STAGE_LABEL[stage]}
          <span className="sr-only">
            : {count} {count === 1 ? "application" : "applications"}
          </span>
        </span>
        {count > 0 && (
          <span className="block text-[0.84375rem] leading-[1.35] text-ink-2">
            {companies(apps)}
          </span>
        )}
      </span>
      <StageHalftone stage={stage} count={count} />
      <span
        aria-hidden
        className={cn(
          "type-figure text-right text-[1.875rem] leading-[0.8]",
          count === 0 && "text-ink-3",
        )}
      >
        {count}
      </span>
    </li>
  );
}

/**
 * My applications at a glance: each stage as halftone blocks, one per application, the
 * print growing denser the further along it is, with the companies named.
 */
export function Pipeline({
  items,
  pending,
  failed,
  onRetry,
  className,
}: {
  items: Application[];
  pending: boolean;
  failed: boolean;
  onRetry: () => void;
  className?: string;
}) {
  const of = (stage: Stage) => items.filter((app) => app.stage === stage);
  const empty = items.length === 0;
  const stages: Stage[] = empty
    ? FIRST_STAGES
    : of("rejected").length > 0
      ? [...PATH, "rejected"]
      : PATH;
  return (
    <HomeSection
      id="pipeline-heading"
      title="My applications"
      more={
        empty ? undefined : { to: "/applications", label: "All applications" }
      }
      className={className}
    >
      {pending ? (
        <RowsLoading rows={4} />
      ) : failed ? (
        <SectionError what="your applications" onRetry={onRetry} />
      ) : (
        <>
          <ul className="mt-0.5">
            {stages.map((stage) => (
              <StageRow key={stage} stage={stage} apps={of(stage)} />
            ))}
          </ul>
          {empty ? (
            <div className="mt-3 grid justify-items-start gap-1">
              <p className="max-w-[52ch] text-[0.9375rem] text-ink-2">
                Save a job you like and it lands here. Tailr prepares the
                application; you decide and apply.
              </p>
              <AddJobDialog variant="link" />
            </div>
          ) : (
            <p className="mt-3 text-[0.84375rem] text-ink-3">
              {items.length === 1
                ? "1 application"
                : `${items.length} applications`}
              . The denser the print, the further along it is.
            </p>
          )}
        </>
      )}
    </HomeSection>
  );
}
