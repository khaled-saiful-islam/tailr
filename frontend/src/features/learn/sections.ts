/**
 * How today's edition is laid out: where each post came from, in words, and which section
 * of the page it sits in. Pure, so it's testable.
 */
import type { Post, SourceLink } from "./types";

type SourceFacts = Pick<Post, "source_kind" | "official">;

/** What kind of source a post came from, as its margin says it; null for an unknown kind. */
export function sourceType(post: SourceFacts): string | null {
  switch (post.source_kind) {
    case "github":
      return "GitHub";
    case "hf":
      return "Model hub";
    case "arxiv":
      return "Research paper";
    case "hn":
      return "Via Hacker News";
    case "web":
      return "Web article";
    case "feed":
    case "page":
      if (post.official === true) return "Company blog";
      if (post.official === false) return "Publication";
      return "Article";
    default:
      return null;
  }
}

export type SectionKey =
  | "big"
  | "top"
  | "releases"
  | "labs"
  | "blogs"
  | "news"
  | "community"
  | "research";

export interface EditionSection {
  key: SectionKey;
  title: string;
  /** One line under the heading on what the section holds. */
  note: string | null;
  posts: Post[];
  /** Printed on the pink panel, larger. */
  lead: boolean;
}

/** The sections after the lead, in the order the page prints them. */
const GROUPS: { key: SectionKey; title: string; note: string | null }[] = [
  {
    key: "releases",
    title: "New releases",
    note: "New models, tools and features you can try",
  },
  { key: "labs", title: "From company and lab blogs", note: null },
  { key: "blogs", title: "From blogs and publications", note: null },
  { key: "news", title: "In the news", note: null },
  { key: "community", title: "From the community", note: null },
  { key: "research", title: "Research", note: "New papers and findings" },
];

/** With more posts than this and no big updates, the first two lead as top stories. */
const TOP_AFTER = 4;
const TOP_COUNT = 2;

/**
 * The section a post belongs in, from its source and label: a release is a release
 * wherever it was found, papers and cutting-edge work are research, and the rest sit with
 * the kind of site that told it.
 */
export function sectionOf(post: Post): SectionKey {
  const kind = post.source_kind;
  if (kind === "github" || kind === "hf") return "releases";
  if (kind === "arxiv" || post.label === "cutting_edge") return "research";
  if (post.label === "just_released") return "releases";
  if (kind === "feed" || kind === "page") {
    if (post.official === true) return "labs";
    return post.official === false ? "community" : "blogs";
  }
  if (kind === "web") return "news";
  return "community";
}

function leadOf(
  posts: Post[],
  filtered: boolean,
): { lead: EditionSection | null; rest: Post[] } {
  const big = posts.filter((post) => post.big);
  if (big.length > 0)
    return {
      lead: {
        key: "big",
        title: "Big updates",
        note: "Added during the day because they matter for your work",
        posts: big,
        lead: true,
      },
      rest: posts.filter((post) => !post.big),
    };
  if (filtered || posts.length <= TOP_AFTER) return { lead: null, rest: posts };
  return {
    lead: {
      key: "top",
      title: "Top stories",
      note: "Ranked first for your work today",
      posts: posts.slice(0, TOP_COUNT),
      lead: true,
    },
    rest: posts.slice(TOP_COUNT),
  };
}

/**
 * Today's posts as the page prints them: big updates (or, without any, the two top
 * stories) on the pink panel, then the sections in a fixed order, each keeping the
 * edition's own order. Empty sections are left out. A filtered list has no top stories.
 * Earlier editions' posts join their sections after today's; only today's can lead.
 */
export function editionSections(
  posts: Post[],
  {
    filtered = false,
    earlier = [],
  }: { filtered?: boolean; earlier?: Post[] } = {},
): EditionSection[] {
  const { lead, rest } = leadOf(posts, filtered);
  const listed = [...rest, ...earlier];
  const groups = GROUPS.map((group) => ({
    ...group,
    lead: false,
    posts: listed.filter((post) => sectionOf(post) === group.key),
  })).filter((group) => group.posts.length > 0);
  return lead ? [lead, ...groups] : groups;
}

export interface SourceTally {
  name: string;
  /** What kind of source it is, or for GitHub whose releases: "openai, langchain-ai". */
  detail: string;
  count: number;
}

/** Owner of a GitHub repository named "owner/repo", or the whole name. */
const repoOwner = (name: string) => name.split("/")[0] ?? name;

/**
 * Where today's posts came from: one line per source with how many posts it gave, most
 * first. GitHub releases count together under GitHub.
 */
export function sourcesToday(posts: Post[]): SourceTally[] {
  const tallies = new Map<string, { details: string[]; count: number }>();
  for (const post of posts) {
    const github = post.source_kind === "github";
    const name = github ? "GitHub" : post.source_name;
    const detail = github ? repoOwner(post.source_name) : sourceType(post);
    const tally = tallies.get(name) ?? { details: [], count: 0 };
    tallies.set(name, {
      count: tally.count + 1,
      details:
        detail && !tally.details.includes(detail)
          ? [...tally.details, detail]
          : tally.details,
    });
  }
  return [...tallies.entries()]
    .map(([name, tally]) => ({
      name,
      detail: tally.details.join(", "),
      count: tally.count,
    }))
    .sort((a, b) => b.count - a.count);
}

/** Other reports of the story, one per name (two "Hacker News discussion" links read as one). */
export function otherSources(post: Post): SourceLink[] {
  const seen = new Set<string>();
  return post.other_sources.filter((source) => {
    const key = source.name.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const plural = (count: number) => `${count} ${count === 1 ? "post" : "posts"}`;

/** "Showing 12 posts, 3 read": what the list holds now. */
export function showingLine(posts: Post[]): string {
  const read = posts.filter((post) => post.read).length;
  return `Showing ${plural(posts.length)}${read > 0 ? `, ${read} read` : ""}`;
}
