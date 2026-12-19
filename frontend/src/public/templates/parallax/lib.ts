/** The Parallax design's small rules, kept apart from its components. */
import { availabilityText, currentRole } from "../../format";
import { outcome, visible } from "../../portfolio/data";
import type { Route } from "../../portfolio/routing";
import type { PageProject, PublicPage } from "../../types";

/** Nav entries only for parts of the page that have something in them. */
export function hasContent(page: PublicPage, to: Route): boolean {
  const part = to.page === "home" ? to.section : to.page;
  switch (part) {
    case "about":
      return (["about", "expertise", "experience", "testimonials"] as const)
        .slice(0, to.page === "home" ? 1 : 4)
        .some((section) => visible(page, section));
    case "work":
      return visible(page, "projects");
    case "experience":
      return visible(page, "experience");
    case "contact":
      return visible(page, "contact");
    default:
      return true;
  }
}

/** What the turning badge says: the status, plus the owner's note when it fits. */
export function ringText(page: PublicPage): string | null {
  const full = availabilityText(page);
  if (!full) return null;
  const [status, note] = full.split(": ");
  const joined = note ? `${status} · ${note}` : status!;
  return joined.length <= 46 ? joined : status!;
}

/** The most a hero line holds before it is cut at a word. */
const HERO_LINE_MAX = 160;

/**
 * The hero's one line: the person's own hero line, else the first sentence of their summary
 * (the whole summary is in About). A first sentence too long for the hero is cut at a word.
 */
export function heroLine(page: PublicPage): string | null {
  const own = page.hero_line?.trim();
  if (own) return own;
  const summary = page.summary?.trim();
  if (!summary) return null;
  const first = summary.match(/^.*?[.!?](?=\s|$)/s)?.[0] ?? summary;
  if (first.length <= HERO_LINE_MAX) return first;
  const cut = first.slice(0, HERO_LINE_MAX);
  const atWord = cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:.—-]+$/, "");
  return `${atWord || cut}…`;
}

/** "Senior AI Engineer — Selat Pay", without repeating the company. */
export function roleLine(page: PublicPage): string | null {
  const company = currentRole(page)?.company;
  const headline = page.headline?.trim() || null;
  if (!headline) return company ?? null;
  if (!company || headline.toLowerCase().includes(company.toLowerCase()))
    return headline;
  return `${headline} — ${company}`;
}

/** Copies of the name in each half of the running line, so a short name still fills it. */
export function repeats(name: string): number {
  return Math.max(1, Math.ceil(14 / Math.max(name.length, 1)));
}

/** Two-digit numbering: 01, 02, … */
export function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** The first four-digit year in a period ("Mar 2021 – Present" → "2021"). */
export function yearOf(period: string | undefined): string | null {
  return period?.match(/\b(19|20)\d{2}\b/)?.[0] ?? null;
}

/** How many projects get a pinned card; the rest go in the index. */
export const STACKED = 4;

/** Words for an image-less card, different from the line already on the card. */
export function coverWords(project: PageProject): string {
  const shown = outcome(project);
  const candidates = [
    project.bullets[0],
    project.case?.problem,
    project.case?.overview,
    project.summary,
  ];
  return (
    candidates.find((text) => text && text.trim() && text !== shown) ??
    project.name
  );
}
