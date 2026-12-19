/** Days and times as Home says them. Pure, so they're testable. */

const LOCALE = "en-MY";

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function plusDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(date.getDate() + days);
  return next;
}

/** "Monday". */
export function weekday(at: Date | string): string {
  return new Intl.DateTimeFormat(LOCALE, { weekday: "long" }).format(
    new Date(at),
  );
}

/** "7:30 am". */
export function clock(at: Date | string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(at));
}

/** "8 Dec", for stamps. */
export function shortDay(at: Date | string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: "numeric",
    month: "short",
  }).format(new Date(at));
}

/** "8 December", for sentences. */
export function longDay(at: Date | string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: "numeric",
    month: "long",
  }).format(new Date(at));
}

/** "today", "yesterday", or "on Friday". */
export function whenLabel(iso: string, now = new Date()): string {
  const then = new Date(iso);
  if (sameDay(then, now)) return "today";
  if (sameDay(then, plusDays(now, -1))) return "yesterday";
  return `on ${weekday(then)}`;
}

/** "today", "tomorrow", or "Monday": a day in the coming week. */
export function comingDay(iso: string, now = new Date()): string {
  const at = new Date(iso);
  if (sameDay(at, now)) return "today";
  if (sameDay(at, plusDays(now, 1))) return "tomorrow";
  return weekday(at);
}

/** "Monday at 7:30 am", "tomorrow at 7:30 am". */
export function dayAt(iso: string, now = new Date()): string {
  return `${comingDay(iso, now)} at ${clock(iso)}`;
}

/** "Monday, 7:30 am": when the next daily job update runs. */
export function nextUpdateLabel(
  iso: string | null | undefined,
  now = new Date(),
): string | null {
  if (!iso) return null;
  return `${comingDay(iso, now)}, ${clock(iso)}`;
}

/** A day in the past: "Thursday" within the week, "8 December" before that. */
export function pastDay(iso: string, now = new Date()): string {
  const days = (now.getTime() - new Date(iso).getTime()) / 86_400_000;
  return days < 6 ? weekday(iso) : longDay(iso);
}

/** "2026-12-18" as that local day (not UTC midnight, which is the day before in the west). */
export function localDay(iso: string): Date {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
}
