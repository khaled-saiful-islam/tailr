import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { sentStamp } from "../dates";

/**
 * The violet date stamp on a sent application. It lands (presses down and settles)
 * only when the application was marked sent just now: the one moment that moves.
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
