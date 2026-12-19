import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import type { Match } from "@/features/brief/api";
import type { Application } from "@/features/tracker/api";
import type { Need } from "@/features/tracker/next";
import { HomeSection, RowsLoading, SectionError } from "./HomeSection";
import { NEED_ACTION, needDetail, needStamp } from "./needs";
import { RubberStamp, StampRow } from "./RubberStamp";
import { shortDay } from "./when";

const SHOWN = 4;
const ACTION = "min-h-[38px] px-[15px] text-[0.9375rem]";

/** The need whose action is the page's one primary button: a call soon, or an application to send. */
function primaryOf(needs: Need[]): Need | undefined {
  return needs.find((need) => need.kind === "soon" || need.kind === "send");
}

function NeedRow({ need, primary }: { need: Need; primary: boolean }) {
  const stamp = needStamp(need);
  return (
    <StampRow
      stamp={<RubberStamp {...stamp} />}
      title={need.title}
      action={
        <Button
          asChild
          size="sm"
          variant={primary ? "primary" : "secondary"}
          className={ACTION}
        >
          <Link to={`/applications/${need.app.id}`}>
            {NEED_ACTION[need.kind]}
            <span className="sr-only">: {need.title}</span>
          </Link>
        </Button>
      }
    >
      {needDetail(need)}
    </StampRow>
  );
}

/** The saved job that has waited longest for an application. */
function longestWaiting(items: Application[]): Application | undefined {
  return items
    .filter((app) => app.stage === "saved" && !app.kit_status)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
}

function NextStep({ to, label }: { to: string; label: string }) {
  return (
    <Button asChild size="sm" variant="secondary" className={ACTION}>
      <Link to={to}>{label}</Link>
    </Button>
  );
}

/** Nothing pressing: say so, then offer the most useful next step there is. */
function Calm({ items, best }: { items: Application[]; best: Match | null }) {
  const waiting = longestWaiting(items);
  return (
    <>
      <p className="mt-3 text-ink-2">
        Nothing needs you right now.
        {waiting || best ? " Here's a good next step." : ""}
      </p>
      <ol>
        {waiting ? (
          <StampRow
            stamp={
              <RubberStamp small="Saved" bold={shortDay(waiting.created_at)} />
            }
            title={`Prepare your application for ${waiting.job.company}`}
            action={
              <NextStep to={`/applications/${waiting.id}`} label="Prepare" />
            }
          >
            {waiting.job.title}
            {waiting.score === null ? "" : `, ${waiting.score}% match`}. Tailr
            writes your CV and cover letter from your profile; you check them
            and apply.
          </StampRow>
        ) : best ? (
          <StampRow
            stamp={<RubberStamp small="Match" bold={`${best.score}%`} />}
            title={`Have a look at ${best.job.title}`}
            action={<NextStep to={`/jobs/${best.id}`} label="Open the job" />}
          >
            {best.job.company}. Save it and Tailr prepares your application.
          </StampRow>
        ) : (
          <StampRow
            stamp={<RubberStamp small="All" bold="Clear" />}
            title="You're up to date"
            action={<NextStep to="/jobs" label="See your jobs" />}
          >
            New jobs arrive with the next search. Tailr tells you when something
            needs you.
          </StampRow>
        )}
      </ol>
    </>
  );
}

/** What to do today, most urgent first: each with a stamp and its one action. */
export function NeedsYou({
  needs,
  items,
  best,
  pending,
  failed,
  onRetry,
  className,
}: {
  needs: Need[];
  items: Application[];
  best: Match | null;
  pending: boolean;
  failed: boolean;
  onRetry: () => void;
  className?: string;
}) {
  const shown = needs.slice(0, SHOWN);
  const primary = primaryOf(shown);
  const more = needs.length - shown.length;
  return (
    <HomeSection
      id="needs-heading"
      title="Needs you now"
      count={needs.length}
      more={{ to: "/applications", label: "My applications" }}
      className={className}
    >
      {pending ? (
        <RowsLoading />
      ) : failed ? (
        <SectionError what="your applications" onRetry={onRetry} />
      ) : shown.length === 0 ? (
        <Calm items={items} best={best} />
      ) : (
        <ol>
          {shown.map((need) => (
            <NeedRow
              key={`${need.kind}-${need.app.id}`}
              need={need}
              primary={need === primary}
            />
          ))}
        </ol>
      )}
      {more > 0 && (
        <p className="mt-3 text-[0.875rem] text-ink-3">
          And {more} more in{" "}
          <Link to="/applications" className="font-semibold text-ink">
            My applications
          </Link>
          .
        </p>
      )}
    </HomeSection>
  );
}
