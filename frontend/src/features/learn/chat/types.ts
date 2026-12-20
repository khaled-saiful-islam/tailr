/** A post's chat, as the server sends it (`contract.ts` checks these against the API). */

export type ChatRole = "question" | "answer";
export type ChatStatus = "writing" | "done" | "failed";

/** A numbered source an answer cites as [n]: the post is 1, pages read follow. */
export interface ChatSource {
  number: number;
  name: string;
  url: string;
}

/** What the answer did on the way: read the post, searched, read a page. */
export interface ChatStep {
  /** "post", "search" or "read", or a newer kind this page doesn't name yet. */
  kind: string;
  label: string;
  done: boolean;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  sources: ChatSource[];
  steps: ChatStep[];
  follow_ups: string[];
  status: ChatStatus;
  created_at: string;
}

export interface ChatPost {
  id: string;
  title: string;
  url: string;
  source_name: string;
  published_at: string | null;
  found_at: string;
}

export interface Chat {
  /** None until the first question. */
  id: string | null;
  post: ChatPost;
  messages: ChatMessage[];
  starters: string[];
  questions_left: number;
  /** When asking opens again, once today's questions are used. */
  questions_reset_at: string | null;
}

export interface ChatRow {
  id: string;
  post: ChatPost;
  questions: number;
  last_question: string;
  last_at: string;
}

export interface Chats {
  chats: ChatRow[];
}

export interface AnswerStarted {
  chat_id: string;
  question: ChatMessage;
  answer: ChatMessage;
}
