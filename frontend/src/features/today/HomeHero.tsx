import type { ReactNode } from "react";
import { Misregistered } from "@/components/riso/Misregistered";
import type { Headline } from "./status";

/** Today's date as a print date: the day, a big misregistered numeral, month and year. */
export function DateBlock({ now = new Date() }: { now?: Date }) {
  const day = new Intl.DateTimeFormat("en-MY", { weekday: "long" }).format(now);
  const month = new Intl.DateTimeFormat("en-MY", {
    month: "long",
    year: "numeric",
  }).format(now);
  return (
    <p className="grid content-start justify-items-start gap-0.5">
      <span className="sr-only">
        {day} {now.getDate()} {month}
      </span>
      <span
        aria-hidden
        className="text-[0.8125rem] font-semibold leading-[1.2] text-ink-2 md:text-[0.9375rem]"
      >
        {day}
      </span>
      <span aria-hidden className="contents">
        <Misregistered
          text={String(now.getDate())}
          offset={{ x: 0.045, y: 0.03 }}
          className="mb-1 mt-1.5 text-[5rem] font-extrabold leading-[0.78] md:text-[7.25rem]"
        />
      </span>
      <span
        aria-hidden
        className="text-[0.8125rem] font-semibold leading-[1.2] text-ink-2 md:text-[0.9375rem]"
      >
        {month}
      </span>
    </p>
  );
}

/** The headline, its key words on the pink highlighter. */
export function HeadlineText({ headline }: { headline: Headline }) {
  return (
    <>
      {headline.before}
      <span className="highlight">{headline.mark}</span>
      {headline.after}
    </>
  );
}

/**
 * The top of Home: the date block, the one fact that matters today with a line under it,
 * the first steps set beneath while Tailr is being set up, and the search ticket on the
 * right (below, on smaller screens).
 * On phones the headline sits beside the date and the rest runs full width under them.
 */
export function HomeHero({
  title,
  lede,
  below,
  ticket,
  busy = false,
}: {
  title: ReactNode;
  lede: ReactNode;
  /** Set under the line, full width: the setup steps on a new account. */
  below?: ReactNode;
  ticket: ReactNode;
  busy?: boolean;
}) {
  return (
    <section
      aria-labelledby="home-heading"
      aria-busy={busy || undefined}
      className="page-wrap grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-[18px] gap-y-4 pb-[30px] pt-5 md:gap-x-11 md:gap-y-8 md:pb-[34px] md:pt-[22px] xl:grid-cols-[auto_minmax(0,1fr)_minmax(300px,372px)]"
    >
      <DateBlock />
      <div className="contents md:block md:min-w-0 md:pt-3.5">
        <h1
          id="home-heading"
          className="type-title col-start-2 self-center md:mb-3.5"
        >
          {title}
        </h1>
        <p className="col-span-full max-w-[54ch] text-[1.0625rem] leading-[1.45] text-ink-2 md:text-[1.1875rem]">
          {lede}
        </p>
        {below && <div className="col-span-full md:mt-[18px]">{below}</div>}
      </div>
      <div className="col-span-full mt-1 xl:col-span-1">{ticket}</div>
    </section>
  );
}
