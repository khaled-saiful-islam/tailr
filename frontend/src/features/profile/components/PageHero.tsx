import type { ReactNode } from "react";
import { Misregistered } from "@/components/riso/Misregistered";
import { cn } from "@/lib/cn";

/**
 * The top of a page, laid out like the zine's front page: an optional display figure
 * printed off register at the left, the title and its one line beside it, and a pale
 * ink ticket at the right for the side note. On phones the figure sits beside the title
 * and everything else follows underneath.
 */
export function PageHero({
  figure,
  title,
  lede,
  actions,
  children,
  aside,
  className,
}: {
  figure?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  /** The page's one primary action, with any quiet ones beside it. */
  actions?: ReactNode;
  /** Anything under the lede, such as a strip of figures. */
  children?: ReactNode;
  /** A ticket (see Ticket) for the side note. */
  aside?: ReactNode;
  className?: string;
}) {
  const withFigure = Boolean(figure);
  return (
    <header
      className={cn(
        "grid items-start gap-x-5 gap-y-5 md:gap-x-9 lg:gap-x-11",
        withFigure
          ? "grid-cols-[auto_minmax(0,1fr)] xl:grid-cols-[auto_minmax(0,1fr)_minmax(18rem,23rem)]"
          : "grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(18rem,23rem)]",
        // A tall ticket spills into an empty third row, so it never pushes the title
        // and its lede apart.
        aside && "xl:grid-rows-[auto_auto_1fr]",
        className,
      )}
    >
      {withFigure && (
        <div className="col-start-1 row-start-1 md:row-span-2">{figure}</div>
      )}
      <h1
        className={cn(
          "type-title row-start-1 min-w-0",
          withFigure
            ? "col-start-2 self-center md:self-end md:pt-3"
            : "col-start-1",
        )}
      >
        {title}
      </h1>
      {(lede || actions || children) && (
        <div
          className={cn(
            "row-start-2 min-w-0",
            withFigure
              ? "col-span-2 md:col-span-1 md:col-start-2"
              : "col-start-1",
          )}
        >
          {lede && (
            <p className="max-w-[42rem] text-[1.0625rem] leading-relaxed text-ink-2">
              {lede}
            </p>
          )}
          {actions && (
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              {actions}
            </div>
          )}
          {children}
        </div>
      )}
      {aside && (
        <div
          className={cn(
            "row-start-3 min-w-0 xl:row-span-3 xl:row-start-1",
            withFigure
              ? "col-span-2 xl:col-span-1 xl:col-start-3"
              : "col-start-1 xl:col-start-2",
          )}
        >
          {aside}
        </div>
      )}
    </header>
  );
}

/**
 * A display figure printed in two inks slightly off register, with a line of words
 * above and below it, read as one sentence: "Your profile is / 100% / complete".
 */
export function HeroFigure({
  above,
  value,
  unit,
  below,
}: {
  above: string;
  value: string;
  unit?: string;
  below: string;
}) {
  return (
    <p className="grid justify-items-start gap-0.5">
      <span className="text-[0.8125rem] font-semibold text-ink-2 md:text-[0.9375rem]">
        {above}{" "}
      </span>
      <span className="my-1 flex items-baseline gap-0.5 leading-none md:my-1.5">
        <Misregistered
          text={value}
          className="text-[4.75rem] font-extrabold leading-[0.78] md:text-[7.25rem]"
        />
        {unit && (
          <span className="type-figure text-[1.75rem] leading-none text-teal-deep md:text-[2.5rem]">
            {unit}
          </span>
        )}
      </span>
      <span className="text-[0.8125rem] font-semibold text-ink-2 md:text-[0.9375rem]">
        {" "}
        {below}
      </span>
    </p>
  );
}

/**
 * A ticket: a side note printed on a pale ink panel with the paper's grain showing
 * through. Teal for information, pink when it needs the person.
 */
export function Ticket({
  title,
  tone = "teal",
  children,
  className,
  headingLevel = 2,
}: {
  title: ReactNode;
  tone?: "teal" | "pink";
  children: ReactNode;
  className?: string;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div
      className={cn(
        tone === "teal" ? "panel-teal" : "panel-pink",
        "px-5 pb-4 pt-5 sm:px-6",
        className,
      )}
    >
      <Heading className="type-heading text-[1.6875rem]">{title}</Heading>
      <div className="mt-2.5 text-[0.9375rem] text-ink-2">{children}</div>
    </div>
  );
}
