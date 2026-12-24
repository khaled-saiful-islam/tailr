/**
 * Learn's API shapes, hand-written from the contract
 * (docs/superpowers/specs/2026-12-16-learn-api-contract.md) until the generated client
 * includes the Learn routes. Field names match the backend exactly.
 */

export type Label =
  | "just_released"
  | "worth_learning"
  | "hot"
  | "becoming_standard"
  | "cutting_edge";
export type Depth = "new" | "using" | "building";
export type Language = "en" | "ms";
export type NotForMeReason =
  "not_my_field" | "too_basic" | "too_advanced" | "already_know";
/** The 30-minute lab is gone: an explainer is the one piece there is. */
export type PieceKind = "explainer";
export type PieceStatus = "writing" | "ready" | "failed";
/** "failed": it went wrong each time Tailr tried, and waits for Try again. */
export type EditionState =
  "ready" | "building" | "empty" | "failed" | "needs_setup";
/** Where a post was found. The backend may add kinds, so any other word can come too. */
export type SourceKind =
  "feed" | "page" | "hn" | "github" | "hf" | "arxiv" | "web";

export interface ProfessionGroup {
  key: string;
  label: string;
}

export interface LearnSettings {
  depth: Depth;
  depth_guessed: boolean;
  topics: string[];
  language: Language;
  /** One or two: the field of the job they want first, their current field second. */
  groups: ProfessionGroup[];
  groups_guessed: boolean;
  has_profile: boolean;
}

/** Every field optional; an omitted field stays as it is. */
export interface LearnSettingsUpdate {
  depth?: Depth;
  topics?: string[];
  language?: Language;
  /** One or two group keys, in order. */
  groups?: string[];
}

export interface SourceLink {
  name: string;
  url: string;
}

export interface Post {
  id: string;
  title: string;
  url: string;
  source_name: string;
  /** A `SourceKind`, or a newer kind this page doesn't name yet. */
  source_kind: string;
  /**
   * From the vendor's own blog, changelog, release or paper. Optional: a server older than
   * this page doesn't send it, and the page then says less about the source.
   */
  official?: boolean;
  published_at: string | null;
  found_at: string;
  label: Label;
  summary: string | null;
  why: string;
  /** Added during the day as a big update. */
  big: boolean;
  /** Added after the person last opened Learn. Always false in Saved. */
  new: boolean;
  /** They opened its explainer or the original, or listened to it. */
  read: boolean;
  saved: boolean;
  /** They've asked about it (its chat may have been started over since). */
  has_chat: boolean;
  /** The same story elsewhere; the official source is `url`. */
  other_sources: SourceLink[];
}

export interface Edition {
  state: EditionState;
  /** The edition's local date, "2026-12-16". */
  date: string | null;
  /** "a Staff Nurse who uses AI at work" */
  picked_for: string;
  next_edition_at: string | null;
  posts: Post[];
  settings: LearnSettings;
}

export interface SavedPosts {
  posts: Post[];
}

/**
 * What earlier editions showed, read marks and all, for as long as posts are kept: one page
 * of whole days, newest first. `next` asks for the days before it; null when there are none.
 */
export interface EarlierPosts {
  posts: Post[];
  next: string | null;
}

/** For Home and the menu: today's edition in brief. Never starts a build. */
export interface LearnNews {
  state: EditionState;
  /** Posts in today's edition. */
  total: number;
  /** Of those, added since the person last opened Learn. */
  unseen: number;
  /** Of those, not read yet. */
  unread: number;
  /** Up to three: unseen first (newest first), then by rank. */
  posts: Post[];
}

/** What "Check for new posts" left behind on its background task. */
export interface RefreshResult {
  added: number;
}

/** A worked example from the reader's field: made up, and always shown as an example. */
export interface ExplainerExample {
  field: string;
  /** Sets it up as made up: "Say you're a ward nurse who …" */
  situation: string;
  /** How the task goes today. */
  before: string;
  /** How it goes with what the post describes. */
  after: string;
}

export interface ExplainerTerm {
  term: string;
  meaning: string;
}

/** A 5-minute explainer of one post. */
export interface ExplainerContent {
  /** The news in two or three sentences. */
  gist: string;
  /** The post in full, as paragraphs, in its order. Older explainers have none. */
  details: string[];
  how_it_works: string;
  /** General background, as paragraphs; only when the story's sources are short. */
  background: string[];
  example: ExplainerExample;
  why_it_matters: string;
  key_points: string[];
  /** Words a beginner may not know; often none. */
  terms: ExplainerTerm[];
}

export interface Piece {
  id: string;
  post_id: string;
  kind: PieceKind;
  status: PieceStatus;
  error: string | null;
  title: string;
  minutes: number;
  /** Null unless ready. */
  content: ExplainerContent | null;
  sources: SourceLink[];
  checked_on: string | null;
  group_label: string;
  depth: Depth;
  language: Language;
}
