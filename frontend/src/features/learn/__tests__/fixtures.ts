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
  big: false,
  new: false,
  saved: false,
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

export const lab = (over: Partial<Piece> = {}): Piece => ({
  id: "lab-1",
  post_id: "a",
  kind: "lab",
  status: "ready",
  error: null,
  title: "Clean a rota with a free assistant",
  minutes: 30,
  content: {
    goal: "Turn a messy rota into a clean one.",
    you_need: [
      { tool: "A spreadsheet app", cost: "free", note: null },
      { tool: "An AI assistant", cost: "free_tier", note: "Any one works." },
      { tool: "A team licence", cost: "paid", note: null },
    ],
    steps: [
      { title: "Copy the rota", detail: "Make a copy first.", code: null },
      { title: "Ask the assistant", detail: "Paste and ask.", code: null },
      { title: "Check the dates", detail: "Look at each row.", code: null },
      {
        title: "Count the shifts",
        detail: "Run this:",
        code: "print(len(rows))",
      },
    ],
    check: ["No duplicate names.", "Every date is a real date."],
    interview: "Say you cleaned a rota with an assistant and checked it.",
  },
  sources: [{ name: "Assistant docs", url: "https://example.org/docs" }],
  checked_on: "2026-12-16",
  group_label: "Nursing",
  depth: "using",
  language: "en",
  ...over,
});

export const explainer = (over: Partial<Piece> = {}): Piece => ({
  ...lab(),
  id: "exp-1",
  kind: "explainer",
  minutes: 5,
  title: "What a spreadsheet assistant is",
  content: {
    what_it_is: "A helper inside your spreadsheet.",
    why_it_matters: "It saves time on rotas.",
    example: { field: "nursing", text: "A ward sister fixes a rota." },
    key_points: ["It drafts", "You check", "It's free to try"],
  },
  ...over,
});
