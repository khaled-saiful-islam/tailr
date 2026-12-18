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
  it("shows its marks, where it's from, and links out in a new tab", async () => {
    await openPage();
    const first = row("First post");
    expect(within(first).getByText("Big update")).toBeInTheDocument();
    expect(within(first).getByText("Hot right now")).toBeInTheDocument();
    expect(within(first).getByText("Example Lab")).toBeInTheDocument();
    const link = within(first).getByRole("link", { name: /^First post/ });
    expect(link).toHaveAttribute("href", "https://example.org/a");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(
      within(first).getByText("4 of the jobs you want ask for spreadsheets"),
    ).toBeInTheDocument();
    expect(
      within(row("Second post")).queryByText("Big update"),
    ).not.toBeInTheDocument();
  });

  it("says nothing about why when there's nothing specific to say", () => {
    renderWithClient(
      <ul>
        <PostRow post={post("a", { why: "" })} />
      </ul>,
    );
    expect(screen.queryByText("Why you:")).not.toBeInTheDocument();
  });

  it("lists the other places that reported the story", () => {
    renderWithClient(
      <ul>
        <PostRow
          post={post("a", {
            other_sources: [
              { name: "Paper A", url: "https://a" },
              { name: "Paper B", url: "https://b" },
            ],
          })}
        />
      </ul>,
    );
    expect(screen.getByRole("link", { name: /Paper B/ })).toHaveAttribute(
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

  it("opens the explainer and the lab on their own pages", () => {
    renderWithClient(
      <ul>
        <PostRow post={post("a")} />
      </ul>,
    );
    expect(
      screen.getByRole("link", { name: /^5-min explainer/ }),
    ).toHaveAttribute("href", "/learn/a/explainer");
    expect(screen.getByRole("link", { name: /^30-min lab/ })).toHaveAttribute(
      "href",
      "/learn/a/lab",
    );
  });

  it("reads larger as the lead, and says when it's new", () => {
    renderWithClient(
      <ul>
        <PostRow post={post("a", { label: "hot" })} lead isNew />
      </ul>,
    );
    const item = screen.getByRole("listitem");
    expect(item).toHaveAttribute("data-mark", "hot");
    expect(screen.getByRole("heading", { name: /Post a/ })).toHaveClass(
      "font-bold",
    );
    expect(screen.getByText("New")).toBeInTheDocument();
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
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "1 thing for you today.",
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
