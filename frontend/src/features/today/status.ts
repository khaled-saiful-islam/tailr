/** What Home says about the day and the job search, in plain words. Pure, so it's testable. */
import type { Brief, Match } from "@/features/brief/api";
import type { RadarSettings } from "@/features/radar/api";
import type { Need } from "@/features/tracker/next";
import { JOB_SITES } from "@/lib/jobSites";
import { listWords, needsSummary } from "./needs";
import { clock, comingDay, dayAt, localDay, weekday, whenLabel } from "./when";

type Stats = Record<string, unknown>;

const num = (stats: Stats, key: string): number | null =>
  typeof stats[key] === "number" ? (stats[key] as number) : null;

/** The facts Home's headline and the line under it are made from. */
export interface DayFacts {
  needs: Need[];
  brief: Brief | null;
  radarReady: boolean;
  /** When the next daily job update runs. */
  nextAt: string | null;
  /** The best job still open (not saved or skipped), if any. */
  best: Match | null;
}

/** A headline in three parts; the middle one prints on the pink highlighter. */
export interface Headline {
  before: string;
  mark: string;
  after: string;
}

const newJobs = (count: number) =>
  count === 1 ? "1 new job" : `${count} new jobs`;

/** How many of the latest search's jobs are good matches (at or above the minimum). */
export function goodMatches(brief: Brief): number {
  const good = num(brief.stats, "good");
  if (good !== null) return good;
  // Searches from before the count was kept: they only saved good matches.
  return brief.stats.below_bar ? 0 : brief.matches.length;
}

/** True when the headline already states how many new jobs the search found. */
export function headlineCountsJobs(facts: DayFacts): boolean {
  return (
    facts.radarReady &&
    facts.needs.length === 0 &&
    facts.brief?.status === "ready" &&
    facts.brief.matches.length > 0
  );
}

/** Home's headline: what matters most today, stated plainly. */
export function homeHeadline(facts: DayFacts, now = new Date()): Headline {
  const { needs, brief } = facts;
  if (!facts.radarReady)
    return { before: "Tell Tailr ", mark: "what job you want", after: "." };
  if (needs.length > 0)
    return needs.length === 1
      ? { before: "", mark: "1 thing", after: " needs you today." }
      : {
          before: "",
          mark: `${needs.length} things`,
          after: " need you today.",
        };
  if (!brief)
    return facts.nextAt
      ? {
          before: "Your first search runs ",
          mark: `${dayAt(facts.nextAt, now)}.`,
          after: "",
        }
      : { before: "Let's find your ", mark: "first jobs", after: "." };
  if (brief.status === "building")
    return { before: "", mark: "Searching", after: " for new jobs." };
  if (brief.status === "failed")
    return { before: "The search ", mark: "didn't finish", after: "." };
  const count = brief.matches.length;
  if (count > 0)
    return {
      before: "",
      mark: newJobs(count),
      after: ` ${whenLabel(brief.finished_at ?? brief.created_at, now)}.`,
    };
  return { before: "", mark: "Nothing", after: " needs you today." };
}

/** How good the new jobs are, in one sentence. */
export function goodLine(good: number, count: number): string {
  if (good === 0)
    return "None is a strong match yet. Have a look, or widen your search settings.";
  if (good === count && count === 2) return "Both are good matches.";
  if (good === count && count > 2) return `All ${count} are good matches.`;
  if (good === 1)
    return count === 1 ? "It's a good match." : "1 is a good match.";
  return `${good} are good matches.`;
}

/** The line under the headline: why it matters and what comes next. */
export function homeLede(facts: DayFacts, now = new Date()): string {
  const { brief, best } = facts;
  if (!facts.radarReady)
    return "Set your search once and Tailr finds matching jobs every morning.";
  if (facts.needs.length > 0) return needsSummary(facts.needs, now);
  if (!brief)
    return `Tailr will search ${JOB_SITES} for you. Until then, check what it read from your CV, and try today's Daily Read.`;
  if (brief.status === "building")
    return `Tailr is checking ${JOB_SITES}. You can keep using Tailr meanwhile.`;
  if (brief.status === "failed")
    return "Try again in a moment. Your applications and earlier jobs are all still here.";
  const count = brief.matches.length;
  if (count > 0) return goodLine(goodMatches(brief), count);
  const when = whenLabel(brief.finished_at ?? brief.created_at, now);
  if (best)
    return `No new jobs ${when}. Your best open match is ${best.job.title} at ${best.job.company}, a ${best.score}% match.`;
  return facts.nextAt
    ? `No new jobs ${when}. Tailr looks again ${dayAt(facts.nextAt, now)}.`
    : `No new jobs ${when}.`;
}

const SOURCE_NAMES: Record<string, string> = {
  linkedin: "LinkedIn",
  jooble: "Jooble",
  jobstreet: "JobStreet",
};

/** Which job sites couldn't be reached, when any couldn't. */
export function sourcesLine(stats: Stats): string | null {
  const sources = stats.sources;
  if (!sources || typeof sources !== "object") return null;
  const entries = Object.entries(
    sources as Record<string, { status?: string } | undefined>,
  );
  // A site that's switched off has the status "off": neither searched nor failed.
  const named = (status: string) =>
    entries
      .filter(([, source]) => source?.status === status)
      .map(([key]) => SOURCE_NAMES[key] ?? key);
  const failed = named("failed");
  const worked = named("ok");
  if (failed.length === 0) return null;
  if (worked.length === 0)
    return `${listWords(failed)} couldn't be reached, so nothing was searched.`;
  return `${listWords(failed)} couldn't be reached, so only ${listWords(worked)} was searched.`;
}

const STEPS = [
  { key: "searching", label: `searching ${JOB_SITES}` },
  { key: "reading", label: "reading each job ad" },
  { key: "measuring", label: "comparing each job with your profile" },
  { key: "reviewing", label: "explaining the best matches" },
] as const;

/** Where a running search has got to: "Step 2 of 4: reading each job ad (44 found)." */
export function stepLine(brief: Brief): string {
  const index = Math.max(
    0,
    STEPS.findIndex((step) => step.key === brief.stage),
  );
  const found = num(brief.stats, "found");
  const note = index === 1 && found !== null ? ` (${found} found)` : "";
  return `Step ${index + 1} of ${STEPS.length}: ${STEPS[index]!.label}${note}.`;
}

/** The search card on Home: the latest result in a title and a line or two. */
export interface Ticket {
  title: string;
  lines: string[];
}

function readyTicket(
  brief: Brief,
  minFit: number | null,
  countInHeadline: boolean,
  now: Date,
): Ticket {
  const count = brief.matches.length;
  const when = whenLabel(brief.finished_at ?? brief.created_at, now);
  const day = when === "today" ? "today" : weekday(localDay(brief.local_date));
  const minimum =
    minFit === null ? "your minimum match" : `your ${minFit}% minimum match`;
  const result =
    count > 0
      ? goodLine(goodMatches(brief), count)
      : brief.stats.below_bar
        ? `None of ${day}'s jobs reached ${minimum}.`
        : "Nothing new matched since the last search.";
  const title = countInHeadline
    ? `${day.charAt(0).toUpperCase()}${day.slice(1)}'s search`
    : `${count > 0 ? newJobs(count) : "No new jobs"} ${when}`;
  const lines = [result, sourcesLine(brief.stats)].filter(
    (line): line is string => Boolean(line),
  );
  return { title, lines };
}

/** What the search card says, for every state of the latest search. */
export function searchTicket(
  brief: Brief | null,
  options: {
    minFit: number | null;
    countInHeadline: boolean;
    radarReady: boolean;
  },
  now = new Date(),
): Ticket {
  if (!options.radarReady)
    return {
      title: "No search set up yet",
      lines: [
        `Tell Tailr the roles, places and pay you want. It searches ${JOB_SITES} every morning after that.`,
      ],
    };
  if (!brief)
    return {
      title: "Don't want to wait?",
      lines: [
        "Search now. It runs in the background, and new jobs show up on Jobs and here.",
      ],
    };
  if (brief.status === "building")
    return {
      title: "Searching now",
      lines: [
        stepLine(brief),
        "It takes a minute or two. You can keep using Tailr.",
      ],
    };
  if (brief.status === "failed")
    return {
      title: "The search didn't finish",
      lines: [
        brief.error ?? "Something went wrong while searching.",
        "Try again in a moment.",
      ],
    };
  return readyTicket(brief, options.minFit, options.countInHeadline, now);
}

const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

/** "07:30" as "7:30 am". */
function timeOfDay(hhmm: string): string {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return clock(new Date(2026, 0, 5, hours ?? 7, minutes ?? 0));
}

/** When the daily job update runs: "Every weekday at 7:30 am". */
export function scheduleLine(settings: RadarSettings): string {
  if (settings.paused) return "Your daily search is paused.";
  const days = [...(settings.brief_days ?? [0, 1, 2, 3, 4, 5, 6])].sort();
  const at = timeOfDay(settings.brief_time);
  if (days.length === 7) return `Every day at ${at}`;
  if (days.join() === "0,1,2,3,4") return `Every weekday at ${at}`;
  return `Every ${listWords(days.map((day) => DAY_NAMES[day] ?? ""))} at ${at}`;
}

/** What Tailr searches for, in a sentence. */
export function searchSummary(settings: RadarSettings): string {
  const roles = settings.roles ?? [];
  if (roles.length === 0)
    return "Choose the jobs, places and pay you want, and Tailr searches for them.";
  const places = settings.places ?? [];
  const parts = [
    `${listWords(roles)} ${roles.length === 1 ? "jobs" : "roles"}`,
    settings.anywhere || places.length === 0
      ? "anywhere in Malaysia"
      : `in ${listWords(places)}`,
    settings.salary_min
      ? `from RM ${settings.salary_min.toLocaleString("en-MY")} a month`
      : null,
  ].filter(Boolean);
  return `${parts.join(", ")}.`;
}

/** The first steps' heading: "Before Monday", or "Before your first search". */
export function firstStepsTitle(nextAt: string | null, now = new Date()) {
  if (!nextAt) return "Before your first search";
  const day = comingDay(nextAt, now);
  return day === "today" ? "Before your first search" : `Before ${day}`;
}

/**
 * The jobs still open to act on, best match first: not saved, skipped, or already on
 * My applications (`tracked` holds the match ids there).
 */
export function openJobs(
  items: readonly Match[],
  tracked: ReadonlySet<string> = new Set(),
): Match[] {
  return items
    .filter((match) => match.status === "new" || match.status === "seen")
    .filter((match) => !tracked.has(match.id))
    .sort((a, b) => b.score - a.score);
}

const MODES: Record<string, string> = {
  hybrid: "hybrid",
  onsite: "on-site",
  remote: "remote",
};

const ringgit = (amount: number) => amount.toLocaleString("en-MY");

/** "RM 11,000 to 14,000", or what the ad says, or "Pay not listed". */
function payShort(job: Match["job"]): string {
  const { salary_min: min, salary_max: max } = job;
  if (min && max)
    return min === max
      ? `RM ${ringgit(min)}`
      : `RM ${ringgit(min)} to ${ringgit(max)}`;
  if (min) return `From RM ${ringgit(min)}`;
  return job.salary_text?.replace(/\s*[–-]\s*/g, " to ") ?? "Pay not listed";
}

/** Where and how: "Kuala Lumpur, hybrid", "Remote in Malaysia". */
function whereLine(job: Match["job"]): string | null {
  const parts = (job.location ?? "").split(",").map((part) => part.trim());
  const place = parts[0] || null;
  const mode = job.work_mode ? (MODES[job.work_mode] ?? null) : null;
  if (mode === "remote" && (!place || place.toLowerCase() === "remote"))
    return parts.length > 1 ? `Remote in ${parts.at(-1)}` : "Remote";
  return [place, mode].filter(Boolean).join(", ") || null;
}

/** A job's place, work mode and pay: "Kuala Lumpur, hybrid. RM 11,000 to 14,000". */
export function jobMeta(job: Match["job"]): string {
  const where = whereLine(job);
  return where ? `${where}. ${payShort(job)}` : payShort(job);
}

/** What New matches says before there are any jobs to show. */
export function firstMatchesTitle(
  hasSearched: boolean,
  nextAt: string | null,
  now = new Date(),
): string {
  const when = nextAt ? dayAt(nextAt, now) : null;
  if (!hasSearched)
    return when
      ? `Your first matches arrive ${when}, best match first.`
      : "Your first matches show up here after the first search, best match first.";
  return when
    ? `No open jobs right now. New matches arrive ${when}, best match first.`
    : "No open jobs right now. New matches show up here after each search.";
}
