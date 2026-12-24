import { CalendarDays, RefreshCw } from "lucide-react";
import { Link } from "react-router";
import { Misregistered } from "@/components/riso/Misregistered";
import { Button } from "@/components/ui/Button";
import type { Edition } from "../types";
import { editionDay, headline, ledeLine, nextEditionLabel } from "../words";

/** The edition's day: its name, a big misregistered numeral, the month. */
function DateBlock({ edition }: { edition: Edition | undefined }) {
  const day = editionDay(edition);
  return (
    <p className="grid content-start justify-items-start gap-0.5 text-[0.8125rem] font-semibold text-ink-2 md:text-[0.9375rem]">
      <span className="sr-only">{day.full}</span>
      <span aria-hidden>{day.weekday}</span>
      <span
        aria-hidden
        className="mb-1 mt-1.5 text-[5rem] leading-[0.78] md:text-[7.25rem]"
      >
        <Misregistered
          text={day.day}
          offset={{ x: 0.045, y: 0.03 }}
          className="font-extrabold tracking-[-0.012em]"
        />
      </span>
      <span aria-hidden>{day.month}</span>
    </p>
  );
}

/**
 * The ticket beside the headline: one button to check for new posts now, when the next
 * edition comes, and the quiet way into Daily Read settings.
 */
function Ticket({
  edition,
  checking,
  onCheck,
  settingsOpen,
  settingsId,
  onToggleSettings,
}: {
  edition: Edition;
  checking: boolean;
  onCheck: () => void;
  settingsOpen: boolean;
  settingsId: string;
  onToggleSettings: () => void;
}) {
  const next = nextEditionLabel(edition.next_edition_at);
  return (
    <aside
      aria-label="Edition updates"
      className="panel-teal col-span-full self-start px-[1.375rem] pb-3 pt-5 md:grid md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:gap-x-8 md:py-4 xl:col-span-1 xl:mt-1 xl:block xl:pb-3 xl:pt-5"
    >
      <div>
        <Button
          onClick={onCheck}
          loading={checking}
          disabled={
            checking ||
            edition.state === "building" ||
            edition.state === "failed"
          }
          icon={<RefreshCw className="size-[1.125rem]" aria-hidden />}
        >
          {checking ? "Checking the sources" : "Check for new posts"}
        </Button>
      </div>
      <div>
        {next && (
          <p className="mt-3.5 flex items-center gap-2 text-[0.9375rem] md:mt-0 xl:mt-3.5">
            <CalendarDays
              className="size-5 shrink-0 text-teal-deep"
              aria-hidden
            />
            <span>
              Next edition <strong className="font-semibold">{next}</strong>
            </span>
          </p>
        )}
        <p className="mt-1.5 text-[0.875rem] text-ink-2">
          Big updates can arrive during the day.{" "}
          <button
            type="button"
            aria-expanded={settingsOpen}
            aria-controls={settingsId}
            onClick={onToggleSettings}
            className="min-h-11 font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.22em] hover:decoration-teal"
          >
            Daily Read settings
          </button>
        </p>
      </div>
      <p
        role="status"
        className="mt-2 text-[0.875rem] text-ink-2 empty:hidden md:col-span-full xl:mt-2"
      >
        {checking
          ? "Tailr is checking every source for new posts. It takes about a minute; keep reading."
          : ""}
      </p>
    </aside>
  );
}

/**
 * Learn's head: the edition's date printed large, "Today's edition" with who it's picked
 * for and how much is still unread, and the ticket to check for new posts.
 */
export function EditionHero({
  edition,
  failed,
  sources,
  settingsOpen,
  onToggleSettings,
  settingsId,
  checking,
  onCheck,
}: {
  edition: Edition | undefined;
  failed: boolean;
  /** How many sources today's posts came from. */
  sources: number;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  settingsId: string;
  /** "Check for new posts" is running. */
  checking: boolean;
  onCheck: () => void;
}) {
  const title = edition
    ? headline(edition)
    : failed
      ? "Today's edition didn't load."
      : " ";
  const lede = edition ? ledeLine(edition, sources) : null;
  const setup = edition?.state === "needs_setup";

  return (
    <section
      aria-labelledby="learn-title"
      className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-[1.125rem] gap-y-4 pb-6 pt-5 md:gap-x-11 md:pb-[1.875rem] md:pt-7 xl:grid-cols-[auto_minmax(0,1fr)_minmax(18.75rem,23.25rem)]"
    >
      <DateBlock edition={edition} />
      <div className="contents md:block md:min-w-0 md:pt-3.5">
        <h1
          id="learn-title"
          aria-live="polite"
          className="type-title self-center md:mb-3.5"
        >
          {title}
        </h1>
        {lede && (
          <p className="col-span-full max-w-[54ch] text-[1.0625rem] leading-[1.45] text-ink-2 md:text-[1.1875rem]">
            {lede.text}
            {lede.stress && (
              <strong className="font-semibold text-ink">{lede.stress}</strong>
            )}
            {lede.end}
          </p>
        )}
        {setup && (
          <Button asChild size="lg" className="col-span-full mt-5 w-max">
            <Link to="/">Get started</Link>
          </Button>
        )}
      </div>
      {edition && !setup && (
        <Ticket
          edition={edition}
          checking={checking}
          onCheck={onCheck}
          settingsOpen={settingsOpen}
          settingsId={settingsId}
          onToggleSettings={onToggleSettings}
        />
      )}
    </section>
  );
}
