import type { Chat, ChatMessage } from "../types";

export const message = (over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: "m1",
  role: "answer",
  text: "",
  sources: [],
  steps: [],
  follow_ups: [],
  status: "done",
  created_at: "2026-12-20T08:00:00Z",
  ...over,
});

export const chat = (over: Partial<Chat> = {}): Chat => ({
  id: null,
  post: {
    id: "a",
    title: "Post a",
    url: "https://example.org/a",
    source_name: "Example Lab",
    published_at: "2026-12-16T06:00:00Z",
    found_at: "2026-12-16T07:00:00Z",
  },
  messages: [],
  starters: ["What's actually new here?", "Explain this simply"],
  questions_left: 20,
  questions_reset_at: null,
  ...over,
});
