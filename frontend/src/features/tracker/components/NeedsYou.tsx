import { Link } from "react-router";
import { cn } from "@/lib/cn";
import type { Application } from "../api";
import { sentStamp } from "../dates";
import { needsYou, type Need, type NeedKind } from "../next";
import type { Stage } from "../stages";

const SHOWN = 4;

/** What each kind of need says on its tab, and the one action its row offers. */
const KIND: Record<NeedKind, { tab: string; action: string }> = {
  soon: { tab: "Coming up", action: "Prepare" },
  follow_up: { tab: "Follow up", action: "See the note" },
  send: { tab: "Ready to send", action: "Check and send" },
  outcome: { tab: "How did it go?", action: "Update" },
  date: { tab: "Add the date", action: "Add date" },
};

/** The tab takes the application's stage colour; a ready application is still "preparing". */
function tabStage(need: Need): Stage | "closed" {
  if (need.kind === "send") return "preparing";
  if (need.kind === "follow_up") return "applied";
  return need.app.stage === "rejected" ? "closed" : need.app.stage;
}

function Calm({ waiting }: { waiting: number }) {
  return (
    <p className="py-5 text-ink-2">
      Nothing needs you right now.{" "}
      {waiting > 0
        ? `${waiting === 1 ? "1 saved job is" : `${waiting} saved jobs are`} waiting: open one to prepare an application.`
        : "Save a job you like from your Jobs page and it lands here."}
    </p>
  );
}

function NeedRow({ need }: { need: Need }) {
  const { tab, action } = KIND[need.kind];
  const stamp =
    need.kind === "follow_up"
      ? sentStamp(need.app.applied_at ?? need.app.stage_changed_at)
      : null;
  return (
    <li className="border-b border-line">
      <Link
        to={`/applications/${need.app.id}`}
        className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 py-4 transition-colors hover:bg-surface-2/60 sm:grid-cols-[7.5rem_minmax(0,1fr)_auto] sm:px-2"
      >
        <span
          data-stage={tabStage(need)}
          className="index-tab type-tab col-span-2 w-fit sm:col-span-1"
        >
          {tab}
        </span>
        <span className="min-w-0">
          <span className="block text-[1.0625rem] font-semibold leading-snug group-hover:underline">
            {need.title}
          </span>
          <span className="mt-0.5 block text-[0.9375rem] leading-snug text-ink-2">
            {need.detail}
          </span>
        </span>
        <span className="flex items-center gap-5">
          {stamp && (
            <span className="date-stamp hidden xl:inline-block" aria-hidden>
              {stamp}
            </span>
          )}
          <span className="inline-flex h-9 items-center whitespace-nowrap rounded-control border-[1.5px] border-primary px-3 text-[0.875rem] font-bold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-ink dark:border-line-strong dark:text-ink">
            {action}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** What to do today, most urgent first: each row tabbed by stage, with one action. */
export function NeedsYou({
  items,
  className,
}: {
  items: Application[];
  className?: string;
}) {
  const needs = needsYou(items);
  const waiting = items.filter(
    (app) => app.stage === "saved" && !app.kit_status,
  ).length;
  const more = needs.length - SHOWN;

  return (
    <section aria-labelledby="needs-heading" className={className}>
      <h2
        id="needs-heading"
        className="type-heading flex items-baseline gap-2.5 border-b-2 border-ink pb-3"
      >
        Needs you now
        {needs.length > 0 && (
          <span className="type-figure text-base text-ink-3">
            {needs.length}
          </span>
        )}
      </h2>
      {needs.length === 0 ? (
        <Calm waiting={waiting} />
      ) : (
        <ul>
          {needs.slice(0, SHOWN).map((need) => (
            <NeedRow key={`${need.kind}-${need.app.id}`} need={need} />
          ))}
        </ul>
      )}
      {more > 0 && (
        <p className={cn("mt-3 text-[0.875rem] text-ink-3")}>
          And {more} more in{" "}
          <Link
            to="/applications"
            className="font-semibold text-chalk underline"
          >
            Applications
          </Link>
          .
        </p>
      )}
    </section>
  );
}
