import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LearnPage } from "../LearnPage";
import { PostRow } from "../components/PostRow";
import { stop } from "../audio";
import { edition, post } from "./fixtures";
import { fakeAudio, fakeServer, renderWithClient } from "./helpers";

const toasts = vi.hoisted(() => {
  const toast = Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() });
  return { toast };
});
vi.mock("sonner", () => ({ toast: toasts.toast }));

afterEach(() => {
  act(() => stop());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const row = (title: string) =>
  screen.getByRole("article", { name: new RegExp(title) });

async function openPage(routes: Record<string, object> = {}) {
  const server = fakeServer({
    "GET /today": {
      body: edition({
        posts: [
          post("a", { title: "First post", big: true, label: "hot" }),
          post("b", { title: "Second post" }),
        ],
      }),
    },
    "GET /saved": { body: { posts: [] } },
    ...routes,
  });
  renderWithClient(<LearnPage />);
  await screen.findByText("First post");
  return server;
}

describe("a post", () => {
  it("shows its label, where it's from, and links out in a new tab", async () => {
    await openPage();
    const first = row("First post");
    expect(
      within(screen.getByRole("region", { name: "Big updates" })).getByRole(
        "article",
      ),
    ).toBe(first);
    expect(within(first).getByText("Hot right now")).toBeInTheDocument();
    expect(within(first).getByText("Example Lab")).toBeInTheDocument();
    expect(within(first).getByText("Published 16 Dec")).toBeInTheDocument();
    const link = within(first).getByRole("link", { name: /^First post/ });
    expect(link).toHaveAttribute("href", "https://example.org/a");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(
      within(first).getByText("4 of the jobs you want ask for spreadsheets"),
    ).toBeInTheDocument();
    expect(row("Second post")).not.toHaveAttribute("data-big");
  });

  it("says nothing about why when there's nothing specific to say", () => {
    renderWithClient(
      <ul>
        <PostRow post={post("a", { why: "" })} />
      </ul>,
    );
    expect(screen.queryByText("Why you")).not.toBeInTheDocument();
  });

  it("times Listen by the summary alone, as the title isn't read", () => {
    const words = (n: number) => Array(n).fill("word").join(" ");
    renderWithClient(
      <ul>
        <PostRow post={post("a", { title: words(60), summary: words(50) })} />
      </ul>,
    );
    // 50 words at 150 a minute; with the title it would be 0:44.
    expect(
      screen.getByRole("button", { name: "Listen to the summary" }),
    ).toHaveTextContent("0:20");
  });

  it("lists the other places that reported the story, each name once", () => {
    renderWithClient(
      <ul>
        <PostRow
          post={post("a", {
            other_sources: [
              { name: "Paper A", url: "https://a" },
              { name: "Hacker News discussion", url: "https://hn/1" },
              { name: "Hacker News discussion", url: "https://hn/2" },
            ],
          })}
        />
      </ul>,
    );
    expect(screen.getByText(/^Also covered by/)).toHaveTextContent(
      "Also covered by Paper A (opens in a new tab), Hacker News discussion (opens in a new tab)",
    );
    expect(screen.getByRole("link", { name: /Paper A/ })).toHaveAttribute(
      "target",
      "_blank",
    );
  });

  it("says when the summary isn't written yet", () => {
    renderWithClient(
      <ul>
        <PostRow post={post("a", { summary: null })} />
      </ul>,
    );
    expect(
      screen.getByText(/Tailr is still writing the summary/),
    ).toBeInTheDocument();
  });

  it("opens its explainer on its own page, and offers nothing else to do", () => {
    renderWithClient(
      <ul>
        <PostRow post={post("a")} />
      </ul>,
    );
    expect(
      screen.getByRole("link", { name: /^5-min explainer/ }),
    ).toHaveAttribute("href", "/daily-read/a/explainer");
    expect(
      screen.queryByRole("link", { name: /min lab/i }),
    ).not.toBeInTheDocument();
  });

  it("says what kind of source it came from, when Tailr knows the kind", () => {
    renderWithClient(
      <ul>
        <PostRow post={post("a", { title: "A study", source_kind: "arxiv" })} />
        <PostRow post={post("b", { title: "A launch", official: true })} />
        <PostRow
          post={post("c", { title: "Odd one", source_kind: "pigeon" })}
        />
      </ul>,
    );
    expect(
      within(row("A study")).getByText("Research paper"),
    ).toBeInTheDocument();
    expect(
      within(row("A launch")).getByText("Company blog"),
    ).toBeInTheDocument();
    expect(row("Odd one")).not.toHaveTextContent(/pigeon|Article|Paper/);
  });

  it("reads larger on the lead panel, and says when it's new", () => {
    renderWithClient(
      <ul>
        <PostRow post={post("a", { label: "hot" })} big isNew />
      </ul>,
    );
    expect(screen.getByRole("article")).toHaveAttribute("data-big", "true");
    expect(screen.getByText("Hot right now")).toHaveAttribute(
      "data-mark",
      "hot",
    );
    expect(screen.getByText("New")).toBeInTheDocument();
  });
});

describe("read marks", () => {
  it("shows a read post muted and stamped Read, with its label gone quiet", () => {
    renderWithClient(
      <ul>
        <PostRow post={post("a", { title: "Done one", read: true })} isNew />
        <PostRow post={post("b", { title: "Fresh one" })} isNew />
      </ul>,
    );
    const done = row("Done one");
    expect(done).toHaveAttribute("data-read", "true");
    expect(within(done).getByText("Read")).toBeInTheDocument();
    expect(within(done).queryByText("New")).not.toBeInTheDocument();
    expect(within(done).getByRole("heading")).toHaveClass("text-ink-3");
    expect(within(done).getByText("Worth learning")).not.toHaveAttribute(
      "data-mark",
    );
    const fresh = row("Fresh one");
    expect(within(fresh).queryByText("Read")).not.toBeInTheDocument();
    expect(within(fresh).getByText("New")).toBeInTheDocument();
  });

  it("marks a post read when its original opens", async () => {
    const user = userEvent.setup();
    const server = await openPage({ "POST /posts/b/read": { status: 204 } });
    await user.click(
      within(row("Second post")).getByRole("link", { name: /^Second post/ }),
    );
    expect(
      await within(row("Second post")).findByText("Read"),
    ).toBeInTheDocument();
    expect(server.count("POST /posts/b/read")).toBe(1);
    expect(
      within(row("First post")).queryByText("Read"),
    ).not.toBeInTheDocument();
  });

  it("marks a post read when another site's report of it opens", async () => {
    const user = userEvent.setup();
    const server = await openPage({
      "GET /today": {
        body: edition({
          posts: [
            post("a", {
              title: "First post",
              other_sources: [
                { name: "The Batch", url: "https://batch.dev/a" },
              ],
            }),
          ],
        }),
      },
      "POST /posts/a/read": { status: 204 },
    });
    await user.click(screen.getByRole("link", { name: /The Batch/ }));
    await waitFor(() => expect(server.count("POST /posts/a/read")).toBe(1));
  });

  it("marks a post read when listening starts", async () => {
    const user = userEvent.setup();
    fakeAudio();
    const server = await openPage({ "POST /posts/a/read": { status: 204 } });
    await user.click(
      within(row("First post")).getByRole("button", {
        name: "Listen to the summary",
      }),
    );
    expect(
      await within(row("First post")).findByText("Read"),
    ).toBeInTheDocument();
    expect(server.count("POST /posts/a/read")).toBe(1);
  });

  it("doesn't ask again for a post that's already read", async () => {
    const user = userEvent.setup();
    const server = await openPage({
      "GET /today": {
        body: edition({
          posts: [post("a", { title: "First post", read: true })],
        }),
      },
    });
    await user.click(screen.getByRole("link", { name: /^First post/ }));
    expect(server.count("POST /posts/a/read")).toBe(0);
  });

  it("takes the Read mark back off if the server says no", async () => {
    const user = userEvent.setup();
    const server = await openPage({
      "POST /posts/a/read": {
        status: 500,
        body: { error: { code: "x", message: "Try later." } },
      },
    });
    await user.click(
      within(row("First post")).getByRole("link", { name: /^First post/ }),
    );
    await waitFor(() => expect(server.count("POST /posts/a/read")).toBe(1));
    await waitFor(() =>
      expect(
        within(row("First post")).queryByText("Read"),
      ).not.toBeInTheDocument(),
    );
  });
});

describe("listening to a summary", () => {
  it("is hidden where the browser can't play audio", () => {
    vi.stubGlobal("Audio", undefined);
    renderWithClient(
      <ul>
        <PostRow post={post("a")} />
      </ul>,
    );
    expect(
      screen.queryByRole("button", { name: /Listen/ }),
    ).not.toBeInTheDocument();
  });

  it("plays Tailr's reading of the summary, and stops", async () => {
    const user = userEvent.setup();
    const { played, paused } = fakeAudio();
    renderWithClient(
      <ul>
        <PostRow post={post("a")} />
      </ul>,
    );
    await user.click(
      screen.getByRole("button", { name: "Listen to the summary" }),
    );
    expect(played).toEqual(["/api/v1/learn/posts/a/audio?v=2"]);
    await user.click(
      await screen.findByRole("button", { name: "Stop reading the summary" }),
    );
    expect(paused).toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Listen to the summary" }),
    ).toBeInTheDocument();
  });

  it("says so when it can't play", async () => {
    const user = userEvent.setup();
    fakeAudio({ fails: true });
    renderWithClient(
      <ul>
        <PostRow post={post("a")} />
      </ul>,
    );
    await user.click(
      screen.getByRole("button", { name: "Listen to the summary" }),
    );
    await waitFor(() =>
      expect(toasts.toast.error).toHaveBeenCalledWith(
        "Couldn't play it. Try again in a moment.",
      ),
    );
    expect(
      screen.getByRole("button", { name: "Listen to the summary" }),
    ).toBeInTheDocument();
  });
});

describe("saving", () => {
  it("saves and un-saves, and the count under Saved follows", async () => {
    const user = userEvent.setup();
    const server = await openPage({
      "PUT /posts/a/saved": { status: 204 },
      "DELETE /posts/a/saved": { status: 204 },
    });
    const save = within(row("First post")).getByRole("button", {
      name: "Save",
    });
    await user.click(save);
    expect(save).toHaveAttribute("aria-pressed", "true");
    expect(save).toHaveTextContent("Saved");
    expect(server.count("PUT /posts/a/saved")).toBe(1);

    await user.click(save);
    await waitFor(() => expect(server.count("DELETE /posts/a/saved")).toBe(1));
    expect(save).toHaveAttribute("aria-pressed", "false");
  });

  it("puts the mark back if saving fails", async () => {
    const user = userEvent.setup();
    await openPage({
      "PUT /posts/a/saved": {
        status: 500,
        body: { error: { code: "x", message: "Try later." } },
      },
    });
    const save = within(row("First post")).getByRole("button", {
      name: "Save",
    });
    await user.click(save);
    await waitFor(() => expect(save).toHaveAttribute("aria-pressed", "false"));
    expect(toasts.toast.error).toHaveBeenCalledWith("Couldn't save it", {
      description: "Try later.",
    });
  });

  it("offers an undo when a post is taken off Saved", async () => {
    const user = userEvent.setup();
    const server = fakeServer({
      "GET /today": { body: edition({ posts: [] }) },
      "GET /saved": {
        body: { posts: [post("s", { title: "Kept post", saved: true })] },
      },
      "DELETE /posts/s/saved": { status: 204 },
      "PUT /posts/s/saved": { status: 204 },
    });
    renderWithClient(<LearnPage />);
    await user.click(await screen.findByRole("tab", { name: /Saved 1/ }));
    server.set("GET /saved", { body: { posts: [] } });
    await user.click(screen.getByRole("button", { name: "Saved" }));
    await waitFor(() =>
      expect(screen.queryByText("Kept post")).not.toBeInTheDocument(),
    );
    const [title, options] = toasts.toast.mock.calls[0] ?? [];
    expect(title).toBe("Removed from Saved");
    server.set("GET /saved", {
      body: { posts: [post("s", { title: "Kept post", saved: true })] },
    });
    options.action.onClick();
    await waitFor(() => expect(server.count("PUT /posts/s/saved")).toBe(1));
    expect(await screen.findByText("Kept post")).toBeInTheDocument();
  });
});

describe("not for me", () => {
  it("removes the post for good with one press", async () => {
    const user = userEvent.setup();
    const server = await openPage({
      "POST /posts/a/not-for-me": { status: 204 },
    });
    await user.click(
      within(row("First post")).getByRole("button", {
        name: /^Not for me/,
      }),
    );
    expect(screen.queryByText("First post")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(
        server.calls.find((call) => call.path === "/posts/a/not-for-me"),
      ).toEqual({
        method: "POST",
        path: "/posts/a/not-for-me",
        body: { reason: null },
      }),
    );
    expect(screen.getByRole("tab", { name: /Today/ })).toHaveTextContent(
      "Today1",
    );
    await waitFor(() =>
      expect(toasts.toast).toHaveBeenCalledWith("Removed for good", {
        description: "You won't see it again, and Tailr shows fewer like it.",
      }),
    );
  });

  it("brings the post back if the server says no", async () => {
    const user = userEvent.setup();
    await openPage({
      "POST /posts/a/not-for-me": {
        status: 500,
        body: { error: { code: "x", message: "Try later." } },
      },
    });
    await user.click(
      within(row("First post")).getByRole("button", {
        name: /^Not for me/,
      }),
    );
    expect(await screen.findByText("First post")).toBeInTheDocument();
    expect(toasts.toast.error).toHaveBeenCalledWith("Couldn't remove it", {
      description: "Try later.",
    });
  });
});

describe("asking about a post", () => {
  it("offers Ask, which opens the post's chat", async () => {
    await openPage();
    const ask = within(row("Second post")).getByRole("link", {
      name: /^Ask\W+Second post$/,
    });
    expect(ask).toHaveAttribute("href", "/daily-read/b/chat");
  });

  it("says Your chat once the post has one", async () => {
    await openPage({
      "GET /today": {
        body: edition({
          posts: [post("a", { title: "First post", has_chat: true })],
        }),
      },
    });
    expect(
      within(row("First post")).getByRole("link", {
        name: /^Your chat\W+First post$/,
      }),
    ).toHaveAttribute("href", "/daily-read/a/chat");
  });
});
