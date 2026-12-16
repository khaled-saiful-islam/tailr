/** What Home says about the latest job search, in plain words. Pure, so it's testable. */
import type { Brief, Match } from "@/features/brief/api";

type Stats = Record<string, number | boolean | undefined>;

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** "today", "yesterday", or "on Friday". */
export function whenLabel(iso: string, now = new Date()): string {
  const then = new Date(iso);
  if (sameDay(then, now)) return "today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(then, yesterday)) return "yesterday";
  return `on ${new Intl.DateTimeFormat("en-MY", { weekday: "long" }).format(then)}`;
}

/** "Monday 7:00 am": when the next daily job update runs. */
export function nextUpdateLabel(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("en-MY", {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** How many of the latest search's jobs are good matches (at or above the minimum). */
export function goodMatches(brief: Brief): number {
  const stats = brief.stats as Stats;
  if (typeof stats.good === "number") return stats.good;
  // Searches from before the count was kept: they only saved good matches.
  return stats.below_bar ? 0 : brief.matches.length;
}

/** Home's headline: the fact that matters most, stated plainly. */
export function headline(
  brief: Brief | null | undefined,
  now = new Date(),
): string {
  if (!brief) return "Let's find your first jobs.";
  if (brief.status === "building") return "Searching for new jobs.";
  if (brief.status === "failed") return "The search didn't finish.";
  const count = brief.matches.length;
  const when = whenLabel(brief.finished_at ?? brief.created_at, now);
  if (count === 0) return `No new jobs ${when}.`;
  return `${count === 1 ? "1 new job" : `${count} new jobs`} ${when}.`;
}

function goodLine(good: number, count: number): string {
  if (good === 0)
    return "None is a strong match yet. Have a look, or widen your search settings.";
  if (good === count && count === 2) return "Both are good matches.";
  if (good === count && count > 2) return `All ${count} are good matches.`;
  if (good === 1)
    return count === 1 ? "It's a good match." : "1 is a good match.";
  return `${good} are good matches.`;
}

/** The line under the headline: how good the new jobs are and when Tailr looks next. */
export function ledeLine(
  brief: Brief | null | undefined,
  next: string | null,
): string {
  const nextSearch = next ? ` Next search ${next}.` : "";
  if (!brief)
    return `You're all set up. Search now, or wait for the morning search.${nextSearch}`;
  if (brief.status === "building")
    return "Tailr is checking LinkedIn and JobStreet. You can keep using Tailr meanwhile.";
  if (brief.status === "failed") return "Try again in a moment.";
  const count = brief.matches.length;
  if (count === 0)
    return `Nothing new matched since the last search.${nextSearch}`;
  const line = goodLine(goodMatches(brief), count);
  return goodMatches(brief) === 0 ? line : `${line}${nextSearch}`;
}

/** "Latest search: 59 jobs looked at, 16 new, 13 kept". Null when there's nothing to say. */
export function searchLine(brief: Brief): string | null {
  const stats = brief.stats as Stats;
  const parts = [
    typeof stats.found === "number" ? `${stats.found} jobs looked at` : null,
    typeof stats.new === "number" ? `${stats.new} new` : null,
    `${brief.matches.length} added to your Jobs page`,
  ].filter(Boolean);
  return parts.length > 1 ? `Latest search: ${parts.join(", ")}.` : null;
}

/** One line on why a job suits you: the AI's take, or the skills you share. */
export function whyLine(match: Match): string | null {
  if (match.review.headline) return match.review.headline;
  const skills = match.review.matched.slice(0, 3);
  return skills.length ? `You have ${skills.join(", ")}.` : null;
}
