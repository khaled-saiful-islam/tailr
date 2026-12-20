import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { QueryClient } from "@tanstack/react-query";
import { learnKeys } from "../api";
import { PiecePage } from "../PiecePage";
import { STEPS, stepOf } from "../steps";
import { stop } from "../audio";
import type { Edition, LearnNews } from "../types";
import { edition, explainer, post } from "./fixtures";
import { fakeAudio, fakeServer, renderAt, testClient } from "./helpers";

// The generated client keeps the fetch it started with, so the task list is stubbed here.
const tasks = vi.hoisted(() => ({
  items: [] as { link: string; status: string; stage: string }[],
}));
vi.mock("@/features/tasks/api", async (original) => ({
  ...(await original<typeof import("@/features/tasks/api")>()),
  useTaskList: () => ({ data: { items: tasks.items, running: 0 } }),
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

afterEach(() => {
  act(() => stop());
  vi.unstubAllGlobals();
  vi.useRealTimers();
  tasks.items = [];
});

const READ = { "POST /posts/a/read": { status: 204 } };

async function openPage(
  routes: Record<string, object>,
  {
    path = "/daily-read/a/explainer",
    client,
  }: { path?: string; client?: QueryClient } = {},
) {
  const user = userEvent.setup(
    vi.isFakeTimers() ? { advanceTimers: vi.advanceTimersByTime } : {},
  );
  const server = fakeServer({ ...READ, ...routes });
  renderAt(path, "/daily-read/:postId/:kind", <PiecePage />, client);
  return { user, server };
}

const ready = {
  "POST /posts/a/pieces": { body: explainer() },
  "GET /pieces/exp-1": { body: explainer() },
};

describe("the explainer page", () => {
  it("says it's writing, then shows the explainer once it's ready, and stops checking", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const writing = explainer({ status: "writing", content: null });
    const { server } = await openPage({
      "POST /posts/a/pieces": { status: 202, body: writing },
      "GET /pieces/exp-1": { body: writing },
    });
    expect(
      await screen.findByText(
        "Tailr is writing your explainer. About 20 seconds.",
      ),
    ).toBeInTheDocument();
    expect(
      server.calls.find((c) => c.path === "/posts/a/pieces")?.body,
    ).toEqual({ kind: "explainer" });

    server.set("GET /pieces/exp-1", { body: explainer() });
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(
      await screen.findByText(/A helper now sits inside your spreadsheet/),
    ).toBeInTheDocument();
    const checks = server.count("GET /pieces/exp-1");
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(server.count("GET /pieces/exp-1")).toBe(checks);
  });

  it("explains the post: the gist, how it works, an example, why it matters, key points and words to know", async () => {
    await openPage(ready);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "What a spreadsheet assistant is",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "A 5-min explainer for Nursing. How deep: Using AI at work.",
      ),
    ).toBeInTheDocument();
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(headings).toEqual([
      "The gist",
      "In detail",
      "How it works",
      "Example",
      "Why it matters to you",
      "Key points",
      "Words to know",
      "Sources",
    ]);
    expect(
      within(screen.getByRole("region", { name: "The gist" })).getByText(
        /It reads the sheet you have open/,
      ),
    ).toBeInTheDocument();
    const detail = screen.getByRole("region", { name: "In detail" });
    expect(within(detail).getAllByText(/\./)).toHaveLength(2); // a paragraph each
    expect(
      within(screen.getByRole("region", { name: "How it works" })).getByText(
        "You ask in plain words and it fills the cells.",
      ),
    ).toBeInTheDocument();
    // Background only comes with a short story.
    expect(
      screen.queryByRole("region", { name: "Background" }),
    ).not.toBeInTheDocument();
    const points = screen.getByRole("region", { name: "Key points" });
    expect(within(points).getAllByRole("listitem")).toHaveLength(3);
    const words = screen.getByRole("region", { name: "Words to know" });
    expect(within(words).getByText("Prompt")).toBeInTheDocument();
    expect(
      within(words).getByText("what you type to ask the AI"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Assistant docs/ }),
    ).toHaveAttribute("href", "https://example.org/docs");
    expect(screen.getByText(/Checked on 16 December 2026/)).toBeInTheDocument();
  });

  it("adds general background for a short story, saying it isn't from the post", async () => {
    const piece = explainer({
      content: {
        ...explainer().content!,
        background: [
          "Spreadsheet helpers read the cells you select.",
          "They suggest formulas as you type.",
        ],
      },
    });
    await openPage({
      "POST /posts/a/pieces": { body: piece },
      "GET /pieces/exp-1": { body: piece },
    });
    const background = await screen.findByRole("region", {
      name: "Background",
    });
    expect(
      within(background).getByText("General context, not from the post."),
    ).toBeInTheDocument();
    expect(
      within(background).getByText("They suggest formulas as you type."),
    ).toBeInTheDocument();
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(headings.slice(0, 4)).toEqual([
      "The gist",
      "In detail",
      "How it works",
      "Background",
    ]);
  });

  it("shows the example as an illustration, with its before and after", async () => {
    await openPage(ready);
    const example = await screen.findByRole("region", { name: "Example" });
    expect(
      within(example).getByText(
        "An illustration from nursing, not a real case.",
      ),
    ).toBeInTheDocument();
    expect(
      within(example).getByText("Say you're a ward sister who plans the rota."),
    ).toBeInTheDocument();
    const before = within(example).getByText("Before").closest("div");
    const after = within(example).getByText("After").closest("div");
    expect(before).toHaveTextContent(
      "Today you copy every name across by hand.",
    );
    expect(after).toHaveTextContent(
      "With the helper, you ask it to fill the rota and then check it.",
    );
  });

  it("leaves out words to know when there are none", async () => {
    const plain = explainer({
      content: { ...explainer().content!, terms: [] },
    });
    await openPage({
      "POST /posts/a/pieces": { body: plain },
      "GET /pieces/exp-1": { body: plain },
    });
    await screen.findByRole("region", { name: "Key points" });
    expect(
      screen.queryByRole("region", { name: "Words to know" }),
    ).not.toBeInTheDocument();
  });

  it("can be heard in Tailr's voice", async () => {
    const { played } = fakeAudio();
    const { user } = await openPage(ready);
    await user.click(
      await screen.findByRole("button", { name: "Listen to this explainer" }),
    );
    expect(played).toEqual(["/api/v1/learn/pieces/exp-1/audio?v=2"]);
  });

  it("links to the original, and to nothing else to do", async () => {
    await openPage(ready);
    expect(
      await screen.findByRole("link", { name: /Read the original/ }),
    ).toHaveAttribute("href", "https://example.org/docs");
    expect(
      screen.queryByRole("link", { name: /min lab/i }),
    ).not.toBeInTheDocument();
  });

  it("says when the explainer couldn't be written, and tries again", async () => {
    const failed = explainer({
      status: "failed",
      content: null,
      error: "The writing service is busy.",
    });
    const { user, server } = await openPage({
      "POST /posts/a/pieces": { body: failed },
      "GET /pieces/exp-1": { body: failed },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The writing service is busy.",
    );
    server.set("POST /posts/a/pieces", { body: explainer() });
    server.set("GET /pieces/exp-1", { body: explainer() });
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText(/A helper now sits inside your spreadsheet/),
    ).toBeInTheDocument();
    expect(server.count("POST /posts/a/pieces")).toBe(2);
  });

  it("says why it couldn't start, in the server's words", async () => {
    await openPage({
      "POST /posts/a/pieces": {
        status: 429,
        body: {
          error: {
            code: "ai_allowance",
            message: "You've used today's AI allowance.",
          },
        },
      },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You've used today's AI allowance.",
    );
  });

  it("takes a report of a mistake and hides the explainer", async () => {
    const { user, server } = await openPage({
      ...ready,
      "POST /pieces/exp-1/report": { status: 204 },
    });
    await user.click(
      await screen.findByRole("button", { name: "Report a mistake" }),
    );
    await user.type(
      screen.getByLabelText("What's wrong? (optional)"),
      "Wrong rota",
    );
    expect(screen.getByText(/10 of 500 letters/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send report" }));
    expect(
      await screen.findByText("Thanks for telling us."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/This explainer is hidden for you/),
    ).toBeInTheDocument();
    expect(server.calls.at(-1)).toEqual({
      method: "POST",
      path: "/pieces/exp-1/report",
      body: { note: "Wrong rota" },
    });
    expect(
      screen.getByRole("link", { name: "Back to Daily Read" }),
    ).toHaveAttribute("href", "/daily-read");
  });

  it("can cancel a report, and sends no note when none is typed", async () => {
    const { user, server } = await openPage({
      ...ready,
      "POST /pieces/exp-1/report": { status: 204 },
    });
    await user.click(
      await screen.findByRole("button", { name: "Report a mistake" }),
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Report a mistake" }));
    await user.click(screen.getByRole("button", { name: "Send report" }));
    await waitFor(() =>
      expect(server.calls.at(-1)?.body).toEqual({ note: null }),
    );
  });
});

describe("opening an explainer reads its post", () => {
  it("marks the post read once, at once, wherever it's listed", async () => {
    const client = testClient();
    client.setQueryData<Edition>(
      learnKeys.today,
      edition({ posts: [post("a"), post("b")] }),
    );
    client.setQueryData<LearnNews>(learnKeys.news, {
      state: "ready",
      total: 2,
      unseen: 0,
      unread: 2,
      posts: [post("a"), post("b")],
    });
    const { server } = await openPage(ready, { client });
    await waitFor(() => expect(server.count("POST /posts/a/read")).toBe(1));
    const today = client.getQueryData<Edition>(learnKeys.today);
    expect(today?.posts.map((p) => p.read)).toEqual([true, false]);
    const news = client.getQueryData<LearnNews>(learnKeys.news);
    expect(news?.unread).toBe(1);
    expect(news?.posts.map((p) => p.read)).toEqual([true, false]);
    await screen.findByRole("region", { name: "Key points" });
    expect(server.count("POST /posts/a/read")).toBe(1);
  });

  it("takes the mark back off if the server says no", async () => {
    const client = testClient();
    client.setQueryData<Edition>(learnKeys.today, edition());
    const { server } = await openPage(
      {
        ...ready,
        "POST /posts/a/read": {
          status: 500,
          body: { error: { code: "x", message: "Try later." } },
        },
      },
      { client },
    );
    await waitFor(() => expect(server.count("POST /posts/a/read")).toBe(1));
    await waitFor(() =>
      expect(
        client.getQueryData<Edition>(learnKeys.today)?.posts[0]?.read,
      ).toBe(false),
    );
  });
});

describe("while it's being written", () => {
  it("shows each step of the work and which one it's on", async () => {
    tasks.items = [
      {
        link: "/daily-read/a/explainer",
        status: "running",
        stage: "Writing your explainer",
      },
    ];
    const writing = explainer({ status: "writing", content: null });
    await openPage({
      "POST /posts/a/pieces": { status: 202, body: writing },
      "GET /pieces/exp-1": { body: writing },
    });
    const current = await screen.findByText(STEPS[1]!, { selector: "span" });
    await waitFor(() =>
      expect(current.closest("li")).toHaveAttribute("aria-current", "step"),
    );
  });

  it("reads the step from the work's stage", () => {
    expect(stepOf(undefined)).toBe(0);
    expect(stepOf("Reading the post")).toBe(0);
    expect(stepOf("Writing your explainer")).toBe(1);
    expect(stepOf("Fixing what the check found")).toBe(1);
    expect(stepOf("Checking it against the sources")).toBe(2);
  });
});

describe("addresses", () => {
  it("sends an old lab link to the post's explainer", async () => {
    const { server } = await openPage(ready, { path: "/daily-read/a/lab" });
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "What a spreadsheet assistant is",
      }),
    ).toBeInTheDocument();
    expect(
      server.calls.find((c) => c.path === "/posts/a/pieces")?.body,
    ).toEqual({ kind: "explainer" });
  });

  it("goes back to Daily Read for an unknown kind", async () => {
    await openPage({}, { path: "/daily-read/a/podcast" });
    expect(await screen.findByText("Somewhere else")).toBeInTheDocument();
  });
});

it("offers to ask about the post", async () => {
  await openPage(ready);
  expect(
    await screen.findByRole("link", { name: "Ask about this post" }),
  ).toHaveAttribute("href", "/daily-read/a/chat");
});
