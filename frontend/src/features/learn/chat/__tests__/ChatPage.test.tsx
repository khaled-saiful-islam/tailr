import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { fakeServer, renderAt } from "../../__tests__/helpers";
import { ChatPage } from "../ChatPage";
import type { AnswerStarted, Chat, ChatMessage } from "../types";
import { opened, stubEventSource } from "./eventSource";
import { chat, message } from "./fixtures";

const STARTERS = [
  "What's new?",
  "Explain this simply",
  "How do I use it?",
  "What to learn?",
];

const question = (text: string, id = `q-${text}`): ChatMessage =>
  message({ id, role: "question", text });

const SOURCES = [
  { number: 1, name: "Example Lab", url: "https://example.org/a" },
  { number: 2, name: "mistral.ai", url: "https://mistral.ai/news/nano" },
  { number: 3, name: "ollama.com", url: "https://ollama.com/library/nano" },
];

function open(body: Chat) {
  const server = fakeServer({ "GET /posts/a/chat": { body } });
  renderAt("/daily-read/a/chat", "/daily-read/:postId/chat", <ChatPage />);
  return server;
}

beforeEach(() => {
  stubEventSource();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => vi.unstubAllGlobals());

it("a new chat offers four starters, and tapping one asks it", async () => {
  const server = open(chat({ starters: STARTERS }));
  expect(
    await screen.findByRole("heading", {
      name: "Ask anything about this post",
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      "I'll answer from the post first, and search the web when it doesn't say.",
    ),
  ).toBeInTheDocument();
  const starters = screen.getByRole("group", { name: "Start with" });
  expect(within(starters).getAllByRole("button")).toHaveLength(4);
  const started: AnswerStarted = {
    chat_id: "c1",
    question: question("Explain this simply"),
    answer: message({ id: "ans", status: "writing" }),
  };
  server.set("POST /posts/a/chat/questions", { status: 202, body: started });
  fireEvent.click(
    within(starters).getByRole("button", { name: "Explain this simply" }),
  );
  await waitFor(() =>
    expect(server.calls.find((c) => c.method === "POST")?.body).toEqual({
      text: "Explain this simply",
    }),
  );
  expect(await screen.findByText("You asked")).toBeInTheDocument();
});

it("while an answer is written: the steps, and nothing else can be asked", async () => {
  open(
    chat({
      id: "c1",
      messages: [
        question("Can I run it?"),
        message({ id: "ans", status: "writing" }),
      ],
    }),
  );
  await screen.findByText("Can I run it?");
  act(() => {
    opened().emit("step", {
      kind: "post",
      label: "Reading the post",
      done: true,
    });
    opened().emit("step", {
      kind: "search",
      label: "nano hardware",
      done: false,
    });
  });
  const steps = screen
    .getAllByRole("listitem")
    .filter((li) => li.closest("[data-steps]"));
  expect(steps.map((li) => li.textContent)).toEqual([
    "Reading the post",
    'Searching the web for "nano hardware"',
  ]);
  expect(steps[0]).not.toHaveAttribute("aria-current");
  expect(steps[1]).toHaveAttribute("aria-current", "step");
  expect(screen.getByRole("textbox", { name: "Your question" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Ask" })).toBeDisabled();
});

it("a finished answer: sources, folded steps, follow-ups on the latest only", async () => {
  const done = (id: string, followUps: string[]) =>
    message({
      id,
      text: "It runs on a laptop [2]. Try it with Ollama [3].",
      sources: SOURCES,
      steps: [
        { kind: "post", label: "Reading the post", done: true },
        { kind: "search", label: "nano hardware", done: true },
        { kind: "read", label: "mistral.ai", done: true },
        { kind: "read", label: "ollama.com", done: true },
      ],
      follow_ups: followUps,
    });
  open(
    chat({
      id: "c1",
      messages: [
        question("First?"),
        done("a1", ["Old follow-up?"]),
        question("Second?"),
        done("a2", ["How do I try it?"]),
      ],
    }),
  );
  await screen.findByText("Second?");
  const links = screen.getAllByRole("link", { name: /mistral\.ai/ });
  for (const link of links) {
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
  }
  expect(screen.getAllByText("Sources")).toHaveLength(2);
  expect(
    screen.getByRole("button", { name: "How do I try it?" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Old follow-up?" }),
  ).not.toBeInTheDocument();
  const [folded] = screen.getAllByRole("button", {
    name: "Used the post and 2 web pages",
  });
  expect(folded).toHaveAttribute("aria-expanded", "false");
  expect(
    screen.queryByText('Searched the web for "nano hardware"'),
  ).not.toBeInTheDocument();
  fireEvent.click(folded!);
  expect(folded).toHaveAttribute("aria-expanded", "true");
  expect(
    screen.getByText('Searched the web for "nano hardware"'),
  ).toBeInTheDocument();
});

it("an answer from the post alone says so", async () => {
  open(
    chat({
      id: "c1",
      messages: [
        question("What?"),
        message({
          id: "a1",
          text: "Two models [1].",
          sources: SOURCES.slice(0, 1),
        }),
      ],
    }),
  );
  expect(
    await screen.findByRole("button", { name: "Answered from the post" }),
  ).toBeInTheDocument();
});

it("a failed answer can be asked again", async () => {
  const server = open(
    chat({
      id: "c1",
      messages: [
        question("Can I run it?"),
        message({ id: "ans", status: "failed" }),
      ],
    }),
  );
  expect(
    await screen.findByText("This answer didn't finish. Ask again.", {
      selector: "p:not(.sr-only)",
    }),
  ).toBeInTheDocument();
  server.set("POST /posts/a/chat/questions", {
    status: 202,
    body: {
      chat_id: "c1",
      question: question("Can I run it?", "q2"),
      answer: message({ id: "ans2", status: "writing" }),
    },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ask again" }));
  await waitFor(() =>
    expect(server.calls.find((c) => c.method === "POST")?.body).toEqual({
      text: "Can I run it?",
    }),
  );
});

it("says when today's questions are used", async () => {
  open(chat({ questions_left: 0, questions_reset_at: "2026-12-21T08:00:00Z" }));
  expect(
    await screen.findByText(
      /^You've asked today's questions\. You can ask more from .+\.$/,
    ),
  ).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Your question" })).toBeDisabled();
});

it("counts the questions left today", async () => {
  open(chat({ questions_left: 1 }));
  expect(
    await screen.findByText(
      "Answers come from the post and the web, with links. 1 question left today.",
    ),
  ).toBeInTheDocument();
});

it("starting over asks first", async () => {
  const server = open(
    chat({
      id: "c1",
      messages: [
        question("First?"),
        message({ id: "a1", text: "Fine [1].", sources: SOURCES }),
      ],
    }),
  );
  server.set("DELETE /chats/c1/messages", { status: 204 });
  fireEvent.click(await screen.findByRole("button", { name: "Start over" }));
  const dialog = await screen.findByRole("dialog", {
    name: "Start this chat over?",
  });
  expect(
    within(dialog).getByText(
      "Your questions and answers here will be deleted.",
    ),
  ).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Start over" }));
  await waitFor(() =>
    expect(server.count("DELETE /chats/c1/messages")).toBe(1),
  );
});

it("typing a question and pressing Enter asks it", async () => {
  const server = open(chat());
  const box = await screen.findByRole("textbox", { name: "Your question" });
  server.set("POST /posts/a/chat/questions", {
    status: 202,
    body: {
      chat_id: "c1",
      question: question("Is it free?"),
      answer: message({ id: "ans", status: "writing" }),
    },
  });
  fireEvent.change(box, { target: { value: "Is it free?" } });
  fireEvent.keyDown(box, { key: "Enter" });
  await waitFor(() =>
    expect(server.count("POST /posts/a/chat/questions")).toBe(1),
  );
  await waitFor(() => expect(box).toHaveValue(""));
});

it("shows why a question was refused", async () => {
  const server = open(chat({ starters: STARTERS }));
  server.set("POST /posts/a/chat/questions", {
    status: 429,
    body: {
      error: {
        code: "chat_daily_limit",
        message:
          "You've asked today's questions. You can ask more within 24 hours.",
      },
    },
  });
  fireEvent.click(
    await screen.findByRole("button", { name: STARTERS[0] ?? "" }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "You've asked today's questions. You can ask more within 24 hours.",
  );
});

it("a screen reader hears the answer without its marks", async () => {
  open(
    chat({
      id: "c1",
      messages: [
        question("What?"),
        message({
          id: "a1",
          text: "Two models [1]. Both open [1, 2].",
          sources: SOURCES,
        }),
      ],
    }),
  );
  await screen.findByText("What?");
  const spoken = document.querySelector('p[aria-live="polite"]');
  expect(spoken?.textContent).toBe("Two models. Both open.");
});
