import { CalendarDays, Search } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import type { Brief } from "@/features/brief/api";
import { useFindNow } from "@/features/brief/useFindNow";
import { cn } from "@/lib/cn";
import type { Ticket } from "./status";

/** The ticket's actions: search now (or again), and the search settings. */
function Actions({
  canSearch,
  searching,
  retry,
}: {
  canSearch: boolean;
  searching: boolean;
  retry: boolean;
}) {
  const { find, starting } = useFindNow();
  return (
    <div className="mt-0.5 flex flex-wrap items-center gap-x-[22px]">
      {canSearch && (
        <Button
          variant="link"
          onClick={find}
          disabled={searching || starting}
          icon={
            searching || starting ? (
              <Spinner className="size-[18px]" label="Searching" />
            ) : (
              <Search className="size-5" aria-hidden />
            )
          }
        >
          {searching
            ? "Searching now"
            : retry
              ? "Try again"
              : "Find new jobs now"}
        </Button>
      )}
      <Button asChild variant="link">
        <Link to="/preferences">
          {canSearch ? "Search settings" : "Set up your search"}
        </Link>
      </Button>
    </div>
  );
}

/**
 * The search card: the latest result in a few plain words, when Tailr looks next, and the
 * two things you can do about it. A teal ticket beside the headline.
 */
export function SearchTicket({
  ticket,
  next,
  brief,
  canSearch,
  className,
}: {
  ticket: Ticket;
  /** "Next search Monday, 7:30 am" or "Every weekday at 7:30 am". */
  next: string | null;
  brief: Brief | null;
  canSearch: boolean;
  className?: string;
}) {
  const searching = brief?.status === "building";
  return (
    <aside
      aria-labelledby="ticket-heading"
      className={cn(
        "panel-teal px-[22px] pb-2.5 pt-5 md:max-xl:grid md:max-xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:max-xl:items-end md:max-xl:gap-x-10",
        className,
      )}
    >
      <div>
        <h2
          id="ticket-heading"
          className="mb-2.5 font-display text-[1.6875rem] font-[750] leading-none [font-stretch:75%]"
        >
          {ticket.title}
        </h2>
        <div
          aria-live="polite"
          className="grid gap-1 text-[0.9375rem] text-ink-2"
        >
          {ticket.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </div>
      <div>
        {next && (
          <p className="mt-3.5 flex items-center gap-2 text-[0.9375rem] text-ink">
            <CalendarDays
              className="size-5 shrink-0 text-teal-deep"
              aria-hidden
            />
            <span>{next}</span>
          </p>
        )}
        <Actions
          canSearch={canSearch}
          searching={searching}
          retry={brief?.status === "failed"}
        />
      </div>
    </aside>
  );
}

/** The ticket while Home loads, or when the search status can't be read. */
export function TicketPlaceholder({
  failed,
  onRetry,
  className,
}: {
  failed: boolean;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <aside
      aria-label="Job search"
      aria-busy={!failed}
      className={cn("panel-teal grid gap-3 px-[22px] pb-4 pt-5", className)}
    >
      {failed ? (
        <div role="alert" className="grid justify-items-start gap-1">
          <p className="font-semibold">Tailr couldn't check your job search.</p>
          <p className="text-[0.9375rem] text-ink-2">
            Check your connection, then try again.
          </p>
          <Button variant="link" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <span className="block h-6 w-3/4 rounded-[2px] bg-surface/60" />
          <span className="block h-4 w-full rounded-[2px] bg-surface/60" />
          <span className="block h-4 w-2/3 rounded-[2px] bg-surface/60" />
        </>
      )}
    </aside>
  );
}
