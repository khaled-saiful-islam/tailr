/** What Learn says, in plain words. Pure, so it's testable. */
import { longDate, relativeTime } from "@/lib/format";
import type {
  Depth,
  Edition,
  Label,
  Language,
  Piece,
  PieceKind,
  Post,
  ToolCost,
} from "./types";

export const LABEL_WORDS: Record<Label, string> = {
  just_released: "Just released",
  worth_learning: "Worth learning",
  hot: "Hot right now",
  becoming_standard: "Becoming standard",
  cutting_edge: "Cutting edge",
};

export const DEPTH_WORDS: Record<Depth, string> = {
  new: "New to AI",
  using: "Using AI at work",
  building: "Building with AI",
};

export const LANGUAGE_WORDS: Record<Language, string> = {
  en: "English",
  ms: "Bahasa Malaysia",
};

export const COST_WORDS: Record<ToolCost, string> = {
  free: "Free",
  free_tier: "Free plan",
  paid: "Paid",
};

export const KIND_WORDS: Record<PieceKind, string> = {
  explainer: "5-min explainer",
  lab: "30-min lab",
};

/** What the sheet says while Tailr writes. */
export const WRITING_WORDS: Record<PieceKind, string> = {
  explainer: "Writing your explainer. About 15 seconds. You can keep reading.",
  lab: "Writing your lab. About 20 seconds. You can keep reading.",
};

/** The order labels are listed in: newest kind of news first, lasting value last. */
export const LABEL_ORDER: Label[] = [
  "just_released",
  "hot",
  "cutting_edge",
  "becoming_standard",
  "worth_learning",
];

/** After "Check for new posts": what changed, in one line. */
export function refreshLine(added: number): string {
  if (added <= 0)
    return "Nothing new since the last check. Tailr checks again every hour.";
  return added === 1
    ? "1 new post, at the top."
    : `${added} new posts, at the top.`;
}

/** About how long the summary takes to hear, at an easy 150 words a minute: "0:20". */
export function listenTime(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const seconds = Math.max(5, Math.round((words / 150) * 60));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** "2026-12-16" as a local date (not UTC midnight, which is the day before in the west). */
export function localDate(iso: string): Date {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
}

function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

/** "tomorrow 7:00 am", "today 3:00 pm" or "Friday 7:00 am". */
export function nextEditionLabel(
  iso: string | null | undefined,
  now = new Date(),
): string | null {
  if (!iso) return null;
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return null;
  const time = new Intl.DateTimeFormat("en-MY", {
    hour: "numeric",
    minute: "2-digit",
  }).format(at);
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const day = sameDay(at, now)
    ? "today"
    : sameDay(at, tomorrow)
      ? "tomorrow"
      : new Intl.DateTimeFormat("en-MY", { weekday: "long" }).format(at);
  return `${day} ${time}`;
}

/** The page's headline: one fact, stated plainly. */
export function headline(edition: Edition): string {
  switch (edition.state) {
    case "building":
      return "Putting today's edition together.";
    case "empty":
      return "Nothing worth your time today.";
    case "needs_setup":
      return "Tell Tailr what you do first.";
    case "ready": {
      const count = edition.posts.length;
      if (count === 0) return "You've been through today's edition.";
      return count === 1
        ? "1 thing for you today."
        : `${count} things for you today.`;
    }
  }
}

/** The line under the headline: who it's picked for and when the next one comes. */
export function ledeLine(edition: Edition, now = new Date()): string {
  const next = nextEditionLabel(edition.next_edition_at, now);
  const nextLine = next ? ` Next edition ${next}.` : "";
  const picked = edition.picked_for
    ? `Picked for ${edition.picked_for}.`
    : "Picked for you.";
  switch (edition.state) {
    case "building":
      return "Tailr is choosing what's worth your time from today's AI news. It takes a minute or two; you can keep using Tailr.";
    case "empty":
      return `Tailr only keeps news with something you can learn or try, and nothing passed that bar for you today.${nextLine}`;
    case "needs_setup":
      return "Learn picks AI news for your work. Add your CV or set up your job search so Tailr knows what that is.";
    case "ready":
      return edition.posts.length === 0
        ? `Saved posts wait under Saved.${nextLine}`
        : `${picked}${nextLine}`;
  }
}

/** The edition's date for the start of the lede: "Wednesday, 16 December". */
export function editionDate(edition: Edition, now = new Date()): string {
  return longDate(edition.date ? localDate(edition.date) : now);
}

/** When the story came out (or when Tailr found it): "2 hours ago", "yesterday". */
export function postWhen(post: Post, now = new Date()): string {
  return relativeTime(post.published_at ?? post.found_at, now);
}

/** "16 December 2026" for "Checked on …". */
export function fullDate(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(localDate(iso));
}

/** "Tailr wrote this from these sources. Checked on 16 December 2026." */
export function sourcesLine(
  piece: Pick<Piece, "sources" | "checked_on">,
): string | null {
  const count = piece.sources.length;
  const wrote =
    count === 0
      ? null
      : `Tailr wrote this from ${count === 1 ? "this source" : "these sources"}.`;
  // The date stays on one line: "16 December 2026".
  const checked = piece.checked_on
    ? `Checked on ${fullDate(piece.checked_on).replace(/ /g, "\u00a0")}.`
    : null;
  return [wrote, checked].filter(Boolean).join(" ") || null;
}
