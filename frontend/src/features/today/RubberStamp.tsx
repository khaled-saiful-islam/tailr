import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A row with a rubber stamp in the margin: a title, a line or two under it, and the
 * row's one action. Home's "Needs you now" and first steps are lists of these.
 */
export function StampRow({
  stamp,
  title,
  children,
  action,
}: {
  stamp: ReactNode;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <li className="rule-dots grid grid-cols-[62px_minmax(0,1fr)] items-start gap-4 pb-[17px] pt-[15px] md:grid-cols-[78px_minmax(0,1fr)] md:gap-[22px]">
      {stamp}
      <div className="min-w-0">
        <h3 className="mb-[3px] text-[1.125rem] font-semibold leading-[1.3]">
          {title}
        </h3>
        <p className="max-w-[52ch] text-[0.9375rem] leading-normal text-ink-2">
          {children}
        </p>
        {action && (
          <div className="mt-2 flex flex-wrap items-center gap-x-[18px] gap-y-2">
            {action}
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * A rubber stamp pressed beside a row: a small line and a bold one in a double-ruled box,
 * in teal ink or on the pink pad. Decoration: the row's own words carry the meaning.
 */
export function RubberStamp({
  small,
  bold,
  pink = false,
  boldFirst = false,
  className,
}: {
  small: string;
  bold: string;
  pink?: boolean;
  boldFirst?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "rubber-stamp mt-1 whitespace-nowrap max-md:min-h-[54px] max-md:min-w-[62px] max-md:px-1 max-md:[&_b]:text-[1.125rem] max-md:[&_small]:text-[0.6875rem]",
        pink && "rubber-stamp-pink",
        className,
      )}
    >
      {boldFirst ? (
        <>
          <b>{bold}</b>
          <small>{small}</small>
        </>
      ) : (
        <>
          <small>{small}</small>
          <b>{bold}</b>
        </>
      )}
    </span>
  );
}
