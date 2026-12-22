import { JOB_SITES } from "@/lib/jobSites";
import type { Match } from "./api";

const SOURCE_LABEL: Record<string, string> = {
  linkedin: "LinkedIn",
  jooble: "Jooble",
  jobstreet: "JobStreet",
};

export function sourceLabel(source: string): string {
  return SOURCE_LABEL[source] ?? source;
}

/** "Petaling Jaya, Selangor, Malaysia" → "Petaling Jaya". */
export function placeLabel(location: string | null | undefined): string | null {
  if (!location) return null;
  const first = location.split(",")[0] ?? "";
  return (
    first
      .replace(/^(WP\.|Federal Territory of|Wilayah Persekutuan)\s*/i, "")
      .trim() || null
  );
}

/** "No Rust experience." → "No Rust experience" (so we can add our own punctuation). */
export function sentence(text: string): string {
  return text.trim().replace(/[.!\s]+$/, "");
}

export function payLabel(job: Match["job"]): string | null {
  if (job.salary_min && job.salary_max) {
    return job.salary_min === job.salary_max
      ? `RM ${job.salary_min.toLocaleString("en-MY")} a month`
      : `RM ${job.salary_min.toLocaleString("en-MY")} to ${job.salary_max.toLocaleString("en-MY")} a month`;
  }
  return job.salary_text ?? null;
}

/** Who, where and pay, for a list row: ["Grab", "Petaling Jaya", "RM 9,000 to 12,000 a month"]. */
export function jobParts(job: Match["job"]): string[] {
  return [job.company, placeLabel(job.location), payLabel(job)].filter(
    (part): part is string => Boolean(part),
  );
}

/** "Grab · Petaling Jaya · RM 9,000 to 12,000 a month". */
export function jobLine(job: Match["job"]): string {
  return jobParts(job).join(" · ");
}

const byScore = (a: Match, b: Match) => b.score - a.score;

/** Jobs at or above the minimum match, and the rest; each best first. */
export function splitAtBar(
  items: readonly Match[],
  bar: number,
): { good: Match[]; other: Match[] } {
  const sorted = [...items].sort(byScore);
  return {
    good: sorted.filter((m) => m.score >= bar),
    other: sorted.filter((m) => m.score < bar),
  };
}

export const WORK_MODE: Record<string, string> = {
  onsite: "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
};

export const PART_LABEL: Record<string, string> = {
  skills: "Skills",
  role: "Job title",
  experience: "Experience",
  location: "Location and work mode",
  pay: "Pay",
  similarity: "Similar wording",
};

export const PART_ORDER = [
  "skills",
  "role",
  "experience",
  "location",
  "pay",
  "similarity",
] as const;

const DAY_MS = 86_400_000;

function startOfDay(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

/**
 * When the job reached your list: "Found today", "Found yesterday", "Found 3 days ago".
 * Jobs you added yourself say "Added". Counts calendar days, as people do.
 */
export function foundLabel(
  match: Pick<Match, "created_at" | "origin">,
  now: Date = new Date(),
): string {
  const verb = match.origin === "pasted" ? "Added" : "Found";
  const days = Math.round(
    (startOfDay(now) - startOfDay(new Date(match.created_at))) / DAY_MS,
  );
  if (days <= 0) return `${verb} today`;
  if (days === 1) return `${verb} yesterday`;
  return `${verb} ${days} days ago`;
}

/** "Kuala Lumpur, hybrid", "Remote", or null when the ad says neither. */
export function placeLine(job: Match["job"]): string | null {
  const place = placeLabel(job.location);
  const mode = job.work_mode ? WORK_MODE[job.work_mode] : null;
  if (place && mode && mode !== place) return `${place}, ${mode.toLowerCase()}`;
  return place ?? mode ?? null;
}

/** Where and pay as one short sentence pair: "Kuala Lumpur, hybrid. RM 9,000 a month". */
export function whereAndPay(job: Match["job"]): string {
  const place = placeLine(job);
  const pay = payLabel(job) ?? "Pay not listed";
  return place ? `${place}. ${pay}` : pay;
}

/** The five parts a match is made of, in the order people read them. */
export const MAIN_PARTS = [
  "skills",
  "role",
  "experience",
  "location",
  "pay",
] as const;

/** Below this, a part is worth pointing out on a list row. */
export const LOW_PART = 60;

/**
 * The weakest of the five parts when it falls below LOW_PART, so a row can say
 * "Skills only 36%"; null when every part is fine.
 */
export function lowestPart(
  parts: Record<string, number>,
): { key: string; label: string; value: number } | null {
  const scored = MAIN_PARTS.filter((key) => parts[key] !== undefined).map(
    (key) => ({ key, label: PART_LABEL[key]!, value: parts[key]! }),
  );
  const lowest = scored.reduce<(typeof scored)[number] | null>(
    (low, part) => (!low || part.value < low.value ? part : low),
    null,
  );
  return lowest && lowest.value < LOW_PART ? lowest : null;
}

/** A headline in three pieces; the middle one prints on the pink highlighter. */
export type Headline = readonly [before: string, mark: string, after: string];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The Jobs page's one fact: what's new, how many, or what to do first. */
export function jobsHeadline({
  total,
  fresh,
  profileReady,
  searchReady,
  searchedBefore,
  keptDays,
}: {
  total: number;
  fresh: number;
  profileReady: boolean;
  searchReady: boolean;
  searchedBefore: boolean;
  keptDays: number;
}): Headline {
  if (total > 0 && fresh > 0)
    return ["", plural(fresh, "new job"), " to look at."];
  if (total > 0) return ["", plural(total, "job"), ", best match first."];
  if (!profileReady) return ["", "Add your CV", " first."];
  if (!searchReady) return ["Tell Tailr ", "what job you want", "."];
  if (searchedBefore)
    return ["", "No jobs", ` from the last ${keptDays} days.`];
  return ["", "No jobs", " yet."];
}

/** The line under the Jobs headline: where the jobs come from, or what to do first. */
export function jobsLede({
  profileReady,
  searchReady,
  total,
  next,
}: {
  profileReady: boolean;
  searchReady: boolean;
  total: number;
  next: string | null;
}): string {
  if (!profileReady)
    return "Tailr compares every job with your experience, so it needs your CV before it can search.";
  if (!searchReady)
    return `Pick the job titles, places and pay you're after. Tailr then searches ${JOB_SITES} and lists the jobs here.`;
  if (total === 0)
    return `Tailr searches every morning${next ? `; the next search is ${next}` : ""}. Or search now: it runs in the background while you carry on.`;
  return "Every job Tailr found for you, plus any you added.";
}
