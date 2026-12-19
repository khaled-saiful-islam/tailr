import { CalendarClock } from "lucide-react";
import { Link } from "react-router";
import { Misregistered } from "@/components/riso/Misregistered";
import { FitTape } from "@/components/ui/FitTape";
import { MinimumScale } from "./MinimumScale";

const linkClass =
  "inline-flex min-h-11 items-center font-semibold underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal";

function parts(iso: string) {
  const date = new Date(iso);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-MY", options).format(date);
  return {
    weekday: part({ weekday: "long" }),
    day: part({ day: "numeric" }),
    month: part({ month: "long" }),
    time: part({ hour: "numeric", minute: "2-digit" }),
  };
}

/**
 * A pale teal ticket: when Tailr searches next, printed as a big misregistered date,
 * and the way to Search settings.
 */
export function NextSearchTicket({
  nextIso,
  paused,
}: {
  nextIso: string | null;
  paused: boolean;
}) {
  const next = nextIso && !paused ? parts(nextIso) : null;
  return (
    <section
      aria-labelledby="next-search"
      className="panel-teal px-5 pb-3 pt-5 sm:px-6"
    >
      <h2 id="next-search" className="type-heading text-[1.5rem]">
        {next ? "Next search" : "Daily job update paused"}
      </h2>
      {next ? (
        <p className="mt-3 flex items-end gap-4">
          <span className="sr-only">
            {next.weekday} {next.day} {next.month}, {next.time}
          </span>
          <Misregistered
            text={next.day}
            className="text-[4.75rem] font-extrabold leading-[0.78]"
          />
          <span aria-hidden className="pb-0.5 leading-tight">
            <span className="block font-semibold">{next.weekday}</span>
            <span className="block text-ink-2">
              {next.month}, {next.time}
            </span>
          </span>
        </p>
      ) : (
        <p className="mt-2 flex gap-2 text-[0.9375rem] text-ink-2">
          <CalendarClock
            className="mt-0.5 size-4 shrink-0 text-teal-deep"
            aria-hidden
          />
          Tailr won't search until you turn it back on.
        </p>
      )}
      <Link to="/preferences" className={`${linkClass} mt-3`}>
        Search settings
      </Link>
    </section>
  );
}

const BANDS = [
  { word: "Great match", range: "85% and up", at: 88 },
  { word: "Good match", range: "70 to 84%", at: 76 },
  { word: "Partial match", range: "50 to 69%", at: 58 },
  { word: "Weak match", range: "Under 50%", at: 34 },
] as const;

/** A key printed in the margin: what a match % means, and where your minimum sits. */
export function MatchKey({ bar }: { bar: number }) {
  return (
    <section aria-labelledby="match-key" className="rule-top">
      <h2 id="match-key" className="type-heading text-[1.5rem]">
        What the % means
      </h2>
      <p className="mt-2 text-[0.9375rem] text-ink-2">
        How well each job suits you, from your skills, job title, years of
        experience, location and work mode, and pay.
      </p>
      <MinimumScale bar={bar} className="mt-5" />
      <ul className="mt-4">
        {BANDS.map((band) => (
          <li
            key={band.word}
            className="rule-dots grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-[0.9375rem]"
          >
            <span aria-hidden className="block">
              <FitTape score={band.at} size="row" />
            </span>
            <span className="font-semibold">{band.word}</span>
            <span className="text-ink-2">{band.range}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[0.875rem] text-ink-2">
        Jobs at or above your minimum come first.{" "}
        <Link
          to="/preferences#minimum-match"
          className="font-semibold underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
        >
          Change the minimum
        </Link>
      </p>
    </section>
  );
}
