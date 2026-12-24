/** What Learn says, in plain words. Pure, so it's testable. */
import { longDate, relativeTime } from "@/lib/format";
import { sourceType } from "./sections";
import type {
  Depth,
  Edition,
  ExplainerContent,
  Label,
  Language,
  Piece,
  Post,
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

export const EXPLAINER_NAME = "5-min explainer";

/** What kind of source a post came from, in a word or two; null for a kind this page doesn't know. */
export function sourceKindWord(
  kind: string,
  official?: boolean,
): string | null {
  return sourceType({ source_kind: kind, official });
}

/** How much of today's edition is left to read: "10 of 12 unread in today's edition." */
export function unreadLine(total: number, unread: number): string {
  if (unread > 0) return `${unread} of ${total} unread in today's edition.`;
  return total === 1
    ? "You've read today's edition."
    : `You've read all ${total} in today's edition.`;
}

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

/** Everything an explainer says, in the order it's read aloud. */
export function explainerText(content: ExplainerContent): string {
  const { example } = content;
  return [
    content.gist,
    ...content.details,
    content.how_it_works,
    ...content.background,
    example.situation,
    example.before,
    example.after,
    content.why_it_matters,
    ...content.key_points,
    ...content.terms.map((item) => `${item.term}: ${item.meaning}`),
  ].join(" ");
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
    case "failed":
      return "Tailr couldn't put today's edition together.";
    case "empty":
      return "Nothing worth your time today.";
    case "needs_setup":
      return "Tell Tailr what you do first.";
    case "ready":
      return edition.posts.length === 0
        ? "You've been through today's edition."
        : "Today's edition";
  }
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/**
 * The line under the headline. For a ready edition: who it's picked for, how many posts
 * from how many sources, and (stressed) how many are still unread.
 */
export function ledeLine(
  edition: Edition,
  sources = 0,
): { text: string; stress: string | null; end: string } {
  const plain = (text: string) => ({ text, stress: null, end: "" });
  switch (edition.state) {
    case "building":
      return plain(
        "Tailr is choosing what's worth your time from today's AI news. It takes a minute or two; you can keep using Tailr.",
      );
    case "failed":
      return plain(
        "Something went wrong each time it tried. Try again now, or come back for the next edition.",
      );
    case "empty":
      return plain(
        "Tailr only keeps news with something you can learn or try, and nothing passed that bar for you today.",
      );
    case "needs_setup":
      return plain(
        "Daily Read picks AI news for your work. Add your CV or set up your job search so Tailr knows what that is.",
      );
    case "ready": {
      const picked = edition.picked_for
        ? `Picked for ${edition.picked_for}.`
        : "Picked for you.";
      const { posts } = edition;
      if (posts.length === 0)
        return plain(`${picked} Saved posts wait under Saved.`);
      const unread = posts.filter((post) => !post.read).length;
      const counts = `${plural(posts.length, "post", "posts")} from ${plural(sources, "source", "sources")}`;
      return unread === 0
        ? plain(`${picked} ${counts}, and you've read every one.`)
        : {
            text: `${picked} ${counts}, and `,
            stress: `${unread} you haven't read yet`,
            end: ".",
          };
    }
  }
}

/** The edition's day, as the date block prints it. */
export function editionDay(
  edition: Edition | undefined,
  now = new Date(),
): { weekday: string; day: string; month: string; full: string } {
  const date = edition?.date ? localDate(edition.date) : now;
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-MY", options).format(date);
  return {
    weekday: part({ weekday: "long" }),
    day: String(date.getDate()),
    month: part({ month: "long", year: "numeric" }),
    full: longDate(date),
  };
}

/** The edition's date for the start of the lede: "Wednesday, 16 December". */
export function editionDate(edition: Edition, now = new Date()): string {
  return longDate(edition.date ? localDate(edition.date) : now);
}

/** "Published today", "Published yesterday", "Found 16 Dec": a post's day in its margin. */
export function postDay(
  post: Pick<Post, "published_at" | "found_at">,
  now = new Date(),
): string {
  const verb = post.published_at ? "Published" : "Found";
  const at = new Date(post.published_at ?? post.found_at);
  if (Number.isNaN(at.getTime())) return verb;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(at, now)) return `${verb} today`;
  if (sameDay(at, yesterday)) return `${verb} yesterday`;
  const day = new Intl.DateTimeFormat("en-MY", {
    day: "numeric",
    month: "short",
  }).format(at);
  return `${verb} ${day}`;
}

/** Who an explainer was written for: "A 5-min explainer for Nursing. How deep: Using AI at work." */
export function explainerFor(
  piece: Pick<Piece, "group_label" | "depth" | "language">,
): string {
  const language = piece.language === "ms" ? ` In ${LANGUAGE_WORDS.ms}.` : "";
  return `A ${EXPLAINER_NAME} for ${piece.group_label}. How deep: ${DEPTH_WORDS[piece.depth]}.${language}`;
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
