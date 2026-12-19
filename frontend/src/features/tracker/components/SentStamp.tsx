import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { sentStamp, stampDay } from "../dates";

/**
 * The teal date stamp on a sent application. It lands (presses down and settles) only
 * when the application was marked sent just now: the one moment that moves.
 */
export function SentStamp({
  iso,
  landed = false,
  className,
  ...props
}: { iso: string; landed?: boolean } & HTMLAttributes<HTMLSpanElement>) {
  const text = sentStamp(iso);
  if (!text) return null;
  return (
    <span
      className={cn("date-stamp", landed && "animate-stamp", className)}
      {...props}
    >
      {text}
    </span>
  );
}

/**
 * The larger rubber stamp, a double-ruled box: a small word over a bold date ("Sent" over
 * "8 Dec"). Teal for a sent application; an offer is pressed on the pink pad.
 */
export function RubberStamp({
  word,
  iso,
  pink = false,
  landed = false,
  className,
}: {
  word: string;
  iso: string;
  pink?: boolean;
  landed?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "rubber-stamp",
        pink && "rubber-stamp-pink",
        landed && "animate-stamp",
        className,
      )}
    >
      <small>{word}</small>
      <b>{stampDay(iso)}</b>
    </span>
  );
}
