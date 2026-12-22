import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Headline } from "../format";

/** The pink "New" sticker, slapped on slightly crooked beside a job that's new to you. */
export function NewSticker({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative isolate inline-block -rotate-3 px-2 pb-0.5 pt-px text-[0.78125rem] font-bold leading-[1.3] text-on-pink",
        "before:absolute before:inset-0 before:-z-10 before:rounded-full before:bg-pink before:[filter:url(#speckle)]",
        className,
      )}
    >
      New
    </span>
  );
}

/** On a job Tailr only has the start of: how far to trust its match. */
export function ShortAdMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block rounded-[2px] px-1.5 pb-px text-[0.78125rem] font-semibold leading-[1.4] text-ink-2 shadow-[inset_0_0_0_1.25px_var(--ink-3)]",
        className,
      )}
    >
      Short ad, rough match
    </span>
  );
}

/** A page's fact headline, with its key words on the pink highlighter. */
export function FactHeadline({
  headline,
  className,
}: {
  headline: Headline;
  className?: string;
}) {
  const [before, mark, after] = headline;
  return (
    <h1 className={cn("type-title", className)}>
      {before}
      <span className="highlight">{mark}</span>
      {after}
    </h1>
  );
}

/**
 * A heading on the 3px teal rule that opens every section, with a quiet count or link
 * beside it.
 */
export function RuleHeading({
  id,
  children,
  aside,
  as: Tag = "h2",
  className,
}: {
  id?: string;
  children: ReactNode;
  aside?: ReactNode;
  as?: "h2" | "h3";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rule-top flex flex-wrap items-baseline gap-x-4 gap-y-1",
        className,
      )}
    >
      <Tag id={id} className="type-heading">
        {children}
      </Tag>
      {aside && (
        <div className="ml-auto flex items-baseline gap-4 font-sans text-[0.875rem]">
          {aside}
        </div>
      )}
    </div>
  );
}
