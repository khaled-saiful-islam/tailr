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
export type PieceKind = "explainer" | "lab";
export type PieceStatus = "writing" | "ready" | "failed";
export type EditionState = "ready" | "building" | "empty" | "needs_setup";
export type ToolCost = "free" | "free_tier" | "paid";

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
  published_at: string | null;
  found_at: string;
  label: Label;
  summary: string | null;
  why: string;
  /** Added during the day as a big update. */
  big: boolean;
  /** Added after the person last opened Learn. Always false in Saved. */
  new: boolean;
  saved: boolean;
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

/** For Home and the menu: today's edition in brief. Never starts a build. */
export interface LearnNews {
  state: EditionState;
  /** Posts in today's edition. */
  total: number;
  /** Of those, added since the person last opened Learn. */
  unseen: number;
  /** Up to three: unseen first (newest first), then by rank. */
  posts: Post[];
}

/** What "Check for new posts" left behind on its background task. */
export interface RefreshResult {
  added: number;
}

export interface ExplainerContent {
  what_it_is: string;
  why_it_matters: string;
  /** An illustration from the reader's field, always shown labelled "Example". */
  example: { field: string; text: string };
  key_points: string[];
}

export interface LabTool {
  tool: string;
  cost: ToolCost;
  note: string | null;
}

export interface LabStep {
  title: string;
  detail: string;
  code: string | null;
}

export interface LabContent {
  goal: string;
  you_need: LabTool[];
  steps: LabStep[];
  check: string[];
  interview: string;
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
  content: ExplainerContent | LabContent | null;
  sources: SourceLink[];
  checked_on: string | null;
  group_label: string;
  depth: Depth;
  language: Language;
}
