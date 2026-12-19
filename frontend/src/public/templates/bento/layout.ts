/** How Bento lays out what a person has: tile spans, the hero numbers, figures in text. */
import { host, yearsOfWork } from "../../format";
import { figures } from "../../portfolio/data";
import type { PublicPage } from "../../types";

export interface Cell {
  key: string;
  /** Columns the tile would like on a four-column grid. */
  span: number;
  /** Who takes the room the missing tiles leave: the highest wins. */
  grow?: number;
}

export interface Placed {
  key: string;
  /** Columns on the four-column grid. */
  lg: number;
  /** Columns on the two-column grid (tablets). */
  md: number;
}

/**
 * Fits one row of tiles to four columns, so a missing tile never leaves a hole:
 * the tile with the highest `grow` takes the room. On two columns, a lone
 * half-width tile is widened so that row fills too.
 */
export function fitRow(cells: readonly Cell[], columns = 4): Placed[] {
  if (!cells.length) return [];
  const wanted = cells.map((cell) => Math.min(cell.span, columns));
  const room = Math.max(0, columns - wanted.reduce((sum, n) => sum + n, 0));
  const grower = cells.reduce(
    (best, cell, index) =>
      (cell.grow ?? 0) > (cells[best]?.grow ?? 0) ? index : best,
    0,
  );
  const lg = wanted.map((n, index) => (index === grower ? n + room : n));
  const md = lg.map((n) => Math.min(2, n));
  const halves = md.filter((n) => n === 1).length;
  const widen = halves % 2 === 1 ? md.lastIndexOf(1) : -1;
  return cells.map((cell, index) => ({
    key: cell.key,
    lg: lg[index] ?? 1,
    md: index === widen ? 2 : (md[index] ?? 1),
  }));
}

/** Packs tiles into rows of four in order, then fits each row so none has a hole. */
export function pack(cells: readonly Cell[], columns = 4): Placed[] {
  const rows = cells.reduce<Cell[][]>((all, cell) => {
    const last = all[all.length - 1];
    const used = last
      ? last.reduce((sum, item) => sum + Math.min(item.span, columns), 0)
      : columns;
    return last && used + Math.min(cell.span, columns) <= columns
      ? [...all.slice(0, -1), [...last, cell]]
      : [...all, [cell]];
  }, []);
  return rows.flatMap((row) => fitRow(row, columns));
}

export interface Figure {
  value: string;
  label: string;
}

/** The hero's numbers: years of work, then the person's own highlights. */
export function heroFigures(page: PublicPage): Figure[] {
  const years = page.experiences.length ? yearsOfWork(page) : null;
  const lead = years
    ? [
        {
          value: `${years} ${years === 1 ? "yr" : "yrs"}`,
          label: "of work experience",
        },
      ]
    : [];
  return [...lead, ...figures(page)].slice(0, 3);
}

/** Highlights the hero had no room for, shown with the achievements. */
export function moreHighlights(page: PublicPage): Figure[] {
  if (page.hidden_sections.includes("highlights")) return [];
  const shown = new Set(heroFigures(page).map((item) => item.label));
  return page.highlights.filter((item) => !shown.has(item.label));
}

/** "38%" → ["", "38", "%"]; "RM2.1m" → ["RM", "2.1", "m"]; words stay whole. */
export function splitFigure(value: string): [string, string, string] {
  const match = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/.exec(value.trim());
  return match
    ? [match[1] ?? "", match[2] ?? "", match[3] ?? ""]
    : ["", value, ""];
}

/** Numbers in prose worth bolding: "40,000", "38%", "3x", "RM1.2m". Not years. */
const NUMBER =
  /((?:RM|US\$|\$|€|£)?\d[\d,]*(?:\.\d+)?(?:\s?(?:%|x|×|k|m|bn|ms|s)\b|%)?)/gi;

function isYear(text: string): boolean {
  return /^(19|20)\d\d$/.test(text);
}

/** Splits prose into plain text and the figures in it, in order. */
export function figuresIn(text: string): { text: string; figure: boolean }[] {
  return text
    .split(NUMBER)
    .filter((part) => part !== "")
    .map((part) => ({
      text: part,
      figure: /\d/.test(part) && !isYear(part) && part.length > 1,
    }));
}

/** The first figure in the text, for a project with no picture. */
export function firstFigure(text: string | null | undefined): string | null {
  if (!text) return null;
  return figuresIn(text).find((part) => part.figure)?.text ?? null;
}

/** "3 yr 9 mo" between a "2023-03" start and now. */
export function tenure(start: string | null, now: Date): string | null {
  const [year, month] = (start ?? "").split("-").map(Number);
  if (!year) return null;
  const months =
    (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - (month || 1));
  if (months < 1) return null;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years ? `${years} yr` : "", rest ? `${rest} mo` : ""]
    .filter(Boolean)
    .join(" ");
}

/** "Nur Aina Rahman" → ["N", "R"]: first and last name. */
export function monogram(name: string): [string, string] {
  const words = name.split(/\s+/).filter(Boolean);
  const first = words[0]?.[0]?.toUpperCase() ?? "T";
  const last =
    words.length > 1 ? (words[words.length - 1]?.[0]?.toUpperCase() ?? "") : "";
  return [first, last];
}

export function firstName(name: string): string {
  return name.split(/\s+/)[0] ?? name;
}

/** "linkedin.com/in/aina" → "in/aina": the part of the address people recognise. */
export function handle(url: string): string {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname.replace(/\/$/, "");
    if (parsed.hostname.endsWith("github.com") && path)
      return `@${path.slice(1)}`;
    if (parsed.hostname.endsWith("linkedin.com") && path) return path.slice(1);
    return path && path.length < 28 ? `${host(url)}${path}` : host(url);
  } catch {
    return url;
  }
}
