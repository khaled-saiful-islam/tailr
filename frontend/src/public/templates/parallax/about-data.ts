/**
 * What the About chapters say: the story cut into at most three chapters, a name for each,
 * the skills and projects each one mentions, and the words set in italic. Pure, so tested.
 */
import { shows, yearsOfWork } from "../../format";
import { quickFacts, type QuickFact } from "../../portfolio/data";
import type { PublicPage } from "../../types";
import { heroLine } from "./lib";

export interface Mark {
  text: string;
  hl: boolean;
}

export interface Chip {
  label: string;
  live: boolean;
}

export interface Chapter {
  kicker: string;
  text: string;
  marks: Mark[];
  chips: Chip[];
  /** Type size: a long chapter is set smaller so it still fits the screen. */
  size: "l" | "m" | "s";
}

const MAX_CHAPTERS = 3;
const MAX_CHIPS = 6;
const MIN_FIRST_CHIPS = 3;
/** Words up to which a chapter is set large, then medium; past that, small. */
const LARGE_UP_TO = 32;
const MEDIUM_UP_TO = 56;

const OUTSIDE =
  /\b(outside (of )?work|spare time|free time|weekends?|side projects?|hobb(y|ies)|away from work|my own (ai )?(products|projects|apps))\b/i;
const ROOTS =
  /\b(\d+\+?\s+years?|behind (that|this)|before (that|this)|previously|started (out|my)|began|background)\b/i;
const FALLBACK_KICKERS = ["The craft", "The work", "The way I work"];
const NUMBERS =
  /\b\d+\+?\s+(years?|months|countries|products|people|users|clients|teams?|languages)\b/gi;

/** Sentences, split after . ! or ? when the next word starts a new sentence. */
function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** The story's pieces: their own About paragraphs, else the summary less the hero's line. */
export function storyPieces(page: PublicPage): string[] {
  const own = page.about.map((text) => text.trim()).filter(Boolean);
  if (own.length) return own;
  const parts = sentences(page.summary?.trim() ?? "");
  return parts[0] && heroLine(page) === parts[0] ? parts.slice(1) : parts;
}

/** At most three chapters, in order, the first ones taking a piece more when they don't divide. */
export function groupPieces(pieces: string[], max = MAX_CHAPTERS): string[] {
  if (pieces.length <= max) return pieces;
  const base = Math.floor(pieces.length / max);
  const extra = pieces.length % max;
  const groups: string[] = [];
  let at = 0;
  for (let index = 0; index < max; index++) {
    const size = base + (index < extra ? 1 : 0);
    groups.push(pieces.slice(at, at + size).join(" "));
    at += size;
  }
  return groups;
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A whole-word pattern; short or all-capital names must match their case ("REST", not "rest"). */
function wordPattern(name: string): RegExp {
  const strict = name.length < 5 || name === name.toUpperCase();
  return new RegExp(`(?<![\\w])${escape(name)}(?![\\w])`, strict ? "" : "i");
}

/** The names the text mentions, in the order it first mentions them. */
export function mentions(text: string, names: string[]): string[] {
  return names
    .map((name) => ({ name, at: text.search(wordPattern(name)) }))
    .filter((hit) => hit.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((hit) => hit.name);
}

/** The text cut around the marked terms, earliest first; every character is kept. */
export function marks(text: string, terms: string[]): Mark[] {
  const found = terms
    .flatMap((term) => {
      const match = wordPattern(term).exec(text);
      return match
        ? [{ at: match.index, end: match.index + match[0].length }]
        : [];
    })
    .sort((a, b) => a.at - b.at || b.end - a.end);
  const parts: Mark[] = [];
  let at = 0;
  for (const hit of found) {
    if (hit.at < at) continue;
    if (hit.at > at) parts.push({ text: text.slice(at, hit.at), hl: false });
    parts.push({ text: text.slice(hit.at, hit.end), hl: true });
    at = hit.end;
  }
  if (at < text.length) parts.push({ text: text.slice(at), hl: false });
  return parts;
}

function kickers(texts: string[]): string[] {
  const used = new Set<string>();
  const fallback = [...FALLBACK_KICKERS];
  return texts.map((text) => {
    const named = OUTSIDE.test(text)
      ? "Outside work"
      : ROOTS.test(text)
        ? "The roots"
        : null;
    const kicker =
      named && !used.has(named) ? named : (fallback.shift() ?? "More");
    used.add(kicker);
    return kicker;
  });
}

function skillNames(page: PublicPage): string[] {
  if (!shows(page, "skills")) return [];
  const technical = page.skills.filter(
    (group) => group.category === "technical",
  );
  const rest = page.skills.filter((group) => group.category !== "technical");
  return [...new Set([...technical, ...rest].flatMap((group) => group.names))];
}

function chipsFor(
  page: PublicPage,
  text: string,
  kicker: string,
  first: boolean,
): Chip[] {
  const skills = skillNames(page);
  const projects = page.projects.map((project) => project.name);
  const live = new Set(page.projects.filter((p) => p.url).map((p) => p.name));
  const named = mentions(text, projects);
  const listed =
    kicker === "Outside work"
      ? [...named, ...projects.filter((n) => !named.includes(n))]
      : named;
  const years = yearsOfWork(page);
  const labels = [
    ...(kicker === "The roots" && years ? [`${years}+ years`] : []),
    ...listed,
    ...mentions(text, skills),
  ];
  if (first && labels.length < MIN_FIRST_CHIPS) {
    labels.push(
      ...skills
        .filter((name) => !labels.includes(name))
        .slice(0, MIN_FIRST_CHIPS - labels.length),
    );
  }
  return [...new Set(labels)]
    .slice(0, MAX_CHIPS)
    .map((label) => ({ label, live: live.has(label) }));
}

/** Years and names of projects and companies; a skill only when nothing else stands out. */
function italicTerms(page: PublicPage, text: string): string[] {
  const numbers = [...text.matchAll(NUMBERS)].map((match) => match[0]);
  const names = mentions(text, [
    ...page.projects.map((project) => project.name),
    ...page.experiences
      .map((role) => role.company)
      .filter((company): company is string => Boolean(company)),
  ]);
  const terms = [...numbers, ...names];
  if (terms.length) return terms;
  return mentions(text, skillNames(page)).slice(0, 1);
}

function sizeOf(text: string): Chapter["size"] {
  const words = text.split(/\s+/).length;
  return words <= LARGE_UP_TO ? "l" : words <= MEDIUM_UP_TO ? "m" : "s";
}

export function chapters(page: PublicPage): Chapter[] {
  const texts = groupPieces(storyPieces(page));
  const names = kickers(texts);
  return texts.map((text, index) => {
    const kicker = names[index]!;
    return {
      kicker,
      text,
      marks: marks(text, italicTerms(page, text)),
      chips: chipsFor(page, text, kicker, index === 0),
      size: sizeOf(text),
    };
  });
}

/** What they are doing now, the usual quick facts, and life away from work. */
export function aboutFacts(page: PublicPage): QuickFact[] {
  return [
    ...(page.currently ? [{ label: "Now", value: page.currently }] : []),
    ...quickFacts(page),
    ...(page.interests.length
      ? [{ label: "Away from work", value: page.interests.join(", ") }]
      : []),
  ];
}
