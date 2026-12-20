import type { Edition, LearnSettings, Piece, Post } from "../types";

export const settings = (over: Partial<LearnSettings> = {}): LearnSettings => ({
  depth: "using",
  depth_guessed: false,
  topics: ["spreadsheets"],
  language: "en",
  groups: [{ key: "nursing", label: "Nursing" }],
  groups_guessed: false,
  has_profile: true,
  ...over,
});

export const post = (id: string, over: Partial<Post> = {}): Post => ({
  id,
  title: `Post ${id}`,
  url: `https://example.org/${id}`,
  source_name: "Example Lab",
  published_at: "2026-12-16T06:00:00Z",
  found_at: "2026-12-16T07:00:00Z",
  label: "worth_learning",
  summary: `Summary of ${id}.`,
  why: "4 of the jobs you want ask for spreadsheets",
  source_kind: "feed",
  big: false,
  new: false,
  read: false,
  saved: false,
  has_chat: false,
  other_sources: [],
  ...over,
});

export const edition = (over: Partial<Edition> = {}): Edition => ({
  state: "ready",
  date: "2026-12-16",
  picked_for: "a Staff Nurse who uses AI at work",
  next_edition_at: "2026-12-17T07:00:00",
  posts: [post("a"), post("b")],
  settings: settings(),
  ...over,
});

export const explainer = (over: Partial<Piece> = {}): Piece => ({
  id: "exp-1",
  post_id: "a",
  kind: "explainer",
  status: "ready",
  error: null,
  title: "What a spreadsheet assistant is",
  minutes: 5,
  content: {
    gist: "A helper now sits inside your spreadsheet. It reads the sheet you have open.",
    details: [
      "It was released for every hospital account this week.",
      "It can't change cells someone else is editing.",
    ],
    how_it_works: "You ask in plain words and it fills the cells.",
    background: [],
    example: {
      field: "nursing",
      situation: "Say you're a ward sister who plans the rota.",
      before: "Today you copy every name across by hand.",
      after: "With the helper, you ask it to fill the rota and then check it.",
    },
    why_it_matters: "It saves time on rotas.",
    key_points: ["It drafts", "You check", "It's free to try"],
    terms: [{ term: "Prompt", meaning: "what you type to ask the AI" }],
  },
  sources: [{ name: "Assistant docs", url: "https://example.org/docs" }],
  checked_on: "2026-12-16",
  group_label: "Nursing",
  depth: "using",
  language: "en",
  ...over,
});
