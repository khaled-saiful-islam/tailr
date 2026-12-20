import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LearnPage } from "../LearnPage";
import { edition, post } from "./fixtures";
import { fakeServer, renderWithClient } from "./helpers";

afterEach(() => vi.unstubAllGlobals());

const savedEmpty = { body: { posts: [] } };
const earlierNone = { body: { posts: [], next: null } };

function serve(
  today: object,
  saved: object = savedEmpty,
  earlier: Parameters<typeof fakeServer>[0][string] = earlierNone,
) {
  return fakeServer({
    "GET /today": { body: today },
    "GET /saved": saved,
    "GET /earlier": earlier,
  });
}

const heading = () => screen.getByRole("heading", { level: 1 });

/** Let time pass, with React told about whatever it changes. */
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("Learn's page", () => {
  it("leads with today's edition, who it's for, what's unread, and the posts", async () => {
    serve(edition());
    renderWithClient(<LearnPage />);
    await waitFor(() => expect(heading()).toHaveTextContent("Today's edition"));
    expect(
      screen.getByText(/Picked for a Staff Nurse who uses AI at work\./),
    ).toHaveTextContent(
      "Picked for a Staff Nurse who uses AI at work. 2 posts from 1 source, and 2 you haven't read yet.",
    );
    expect(screen.getByText("Wednesday, 16 December")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Today 2/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const list = screen.getByRole("tabpanel");
    expect(within(list).getAllByRole("article")).toHaveLength(2);
  });

  it("says one post, not one posts", async () => {
    serve(edition({ posts: [post("a")] }));
    renderWithClient(<LearnPage />);
    expect(
      await screen.findByText(/1 post from 1 source, and/),
    ).toBeInTheDocument();
  });

  it("prints the posts in sections, each under its heading", async () => {
    serve(
      edition({
        posts: [
          post("r", { title: "A release", source_kind: "github" }),
          post("p", { title: "A paper", source_kind: "arxiv" }),
        ],
      }),
    );
    renderWithClient(<LearnPage />);
    const releases = await screen.findByRole("region", {
      name: "New releases",
    });
    expect(within(releases).getByText("A release")).toBeInTheDocument();
    const research = screen.getByRole("region", { name: "Research" });
    expect(within(research).getByText("A paper")).toBeInTheDocument();
  });

  it("lists where today's posts came from, and what they're picked from", async () => {
    serve(
      edition({
        posts: [
          post("a", { source_name: "Simon Willison" }),
          post("b", { source_name: "Simon Willison" }),
          post("c", { source_name: "OpenAI" }),
        ],
      }),
    );
    renderWithClient(<LearnPage />);
    const sources = await screen.findByRole("region", {
      name: "Sources today",
    });
    const rows = within(sources).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "Simon WillisonArticle2 posts",
      "OpenAIArticle1 post",
    ]);
    const picked = screen.getByRole("region", { name: "Picked from" });
    expect(picked).toHaveTextContent(
      "How deep: Using AI at work. Your field: Nursing.",
    );
    expect(
      within(picked).getByRole("list", { name: "Your topics" }),
    ).toHaveTextContent("spreadsheets");
  });

  it("goes to Saved from the side, and back", async () => {
    const user = userEvent.setup();
    serve(edition());
    renderWithClient(<LearnPage />);
    await user.click(
      await screen.findByRole("button", { name: "See saved posts" }),
    );
    const savedTab = screen.getByRole("tab", { name: /Saved/ });
    expect(savedTab).toHaveAttribute("aria-selected", "true");
    expect(savedTab).toHaveFocus();
    await user.click(
      screen.getByRole("button", { name: "Back to today's edition" }),
    );
    expect(screen.getByRole("tab", { name: /Today/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("stays calm while the edition is being put together", async () => {
    serve(edition({ state: "building", posts: [] }));
    renderWithClient(<LearnPage />);
    await waitFor(() =>
      expect(heading()).toHaveTextContent("Putting today's edition together."),
    );
    expect(
      screen
        .getAllByRole("status")
        .some((el) =>
          el.textContent?.includes("Reading today's AI news for you."),
        ),
    ).toBe(true);
  });

  it("gives a reason for an empty edition and a way to see more", async () => {
    const user = userEvent.setup();
    serve(edition({ state: "empty", posts: [] }));
    renderWithClient(<LearnPage />);
    await waitFor(() =>
      expect(heading()).toHaveTextContent("Nothing worth your time today."),
    );
    expect(
      screen.getByText(/nothing passed that bar for you today/),
    ).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", {
      name: /Daily Read settings/,
    });
    await user.click(buttons[buttons.length - 1]!);
    expect(screen.getByRole("heading", { name: "What you see" })).toHaveFocus();
  });

  it("points to Get started when Tailr doesn't know the person yet", async () => {
    serve(edition({ state: "needs_setup", posts: [] }));
    renderWithClient(<LearnPage />);
    await waitFor(() =>
      expect(heading()).toHaveTextContent("Tell Tailr what you do first."),
    );
    expect(screen.getByRole("link", { name: "Get started" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Daily Read settings/ }),
    ).not.toBeInTheDocument();
  });

  it("says when today's edition didn't load, and tries again", async () => {
    const user = userEvent.setup();
    const server = fakeServer({
      "GET /today": {
        status: 500,
        body: { error: { code: "boom", message: "The server had a problem." } },
      },
      "GET /saved": savedEmpty,
    });
    renderWithClient(<LearnPage />);
    await waitFor(() =>
      expect(heading()).toHaveTextContent("Today's edition didn't load."),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The server had a problem.",
    );
    server.set("GET /today", { body: edition() });
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(heading()).toHaveTextContent("Today's edition"));
  });

  it("keeps saved posts under Saved", async () => {
    const user = userEvent.setup();
    serve(edition(), {
      body: { posts: [post("s", { title: "A saved post", saved: true })] },
    });
    renderWithClient(<LearnPage />);
    const savedTab = await screen.findByRole("tab", { name: /Saved 1/ });
    await user.click(savedTab);
    expect(savedTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute(
      "aria-labelledby",
      savedTab.id,
    );
    expect(screen.getByText("A saved post")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Not for me" }),
    ).not.toBeInTheDocument();
  });

  it("says what Saved is for while it's empty", async () => {
    const user = userEvent.setup();
    serve(edition());
    renderWithClient(<LearnPage />);
    await user.click(await screen.findByRole("tab", { name: /Saved 0/ }));
    expect(
      screen.getByText(/Save posts you want to come back to/),
    ).toBeInTheDocument();
  });

  it("checks again every 3 s while building, and stops once it's ready", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const server = serve(edition({ state: "building", posts: [] }));
      renderWithClient(<LearnPage />);
      await waitFor(() => expect(server.count("GET /today")).toBe(1));
      await wait(3000);
      await waitFor(() => expect(server.count("GET /today")).toBe(2));

      server.set("GET /today", { body: edition() });
      await wait(3000);
      await waitFor(() =>
        expect(heading()).toHaveTextContent("Today's edition"),
      );
      const settled = server.count("GET /today");
      await wait(9000);
      expect(server.count("GET /today")).toBe(settled);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("the label filters", () => {
  it("lists all five labels with their counts, and can't press an empty one", async () => {
    serve(edition({ posts: [post("a", { label: "hot" })] }));
    renderWithClient(<LearnPage />);
    const filters = await screen.findByRole("group", {
      name: "Filter by label",
    });
    const names = within(filters)
      .getAllByRole("button")
      .map((button) => button.textContent);
    expect(names).toEqual([
      "All1",
      "Just released0",
      "Hot right now1",
      "Cutting edge0",
      "Becoming standard0",
      "Worth learning0",
    ]);
    expect(
      within(filters).getByRole("button", { name: /Cutting edge/ }),
    ).toBeDisabled();
    expect(screen.getByText("Showing 1 post")).toBeInTheDocument();
  });

  it("shows only the posts with the label pressed, and all of them again", async () => {
    const user = userEvent.setup();
    serve(
      edition({
        posts: [
          post("a", { title: "Hot post", label: "hot" }),
          post("b", { title: "Learning post", label: "worth_learning" }),
        ],
      }),
    );
    renderWithClient(<LearnPage />);
    const hot = await screen.findByRole("button", {
      name: /Hot right now 1/,
    });
    await user.click(hot);
    expect(hot).toHaveAttribute("aria-pressed", "true");
    const list = screen.getByRole("tabpanel");
    expect(within(list).getByText("Hot post")).toBeInTheDocument();
    expect(within(list).queryByText("Learning post")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 1 post")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /All 2/ }));
    expect(within(list).getByText("Learning post")).toBeInTheDocument();
  });

  it("tells the server the posts have been seen, and keeps their New mark", async () => {
    const server = fakeServer({
      "GET /today": {
        body: edition({
          posts: [post("a", { title: "Fresh", new: true }), post("b")],
        }),
      },
      "GET /saved": savedEmpty,
      "POST /seen": { status: 204 },
    });
    renderWithClient(<LearnPage />);
    await waitFor(() => expect(server.count("POST /seen")).toBe(1));
    expect(
      within(screen.getByRole("tabpanel")).getByText("New"),
    ).toBeInTheDocument();
  });

  it("marks nothing new when everything is, as on the first visit of the day", async () => {
    serve(
      edition({
        posts: [post("a", { new: true }), post("b", { new: true })],
      }),
    );
    renderWithClient(<LearnPage />);
    await screen.findByText("Post a");
    expect(screen.queryByText("New")).not.toBeInTheDocument();
  });
});

describe("earlier posts", () => {
  const rowOf = (title: string) =>
    screen
      .getByRole("heading", { name: new RegExp(`^${title}`) })
      .closest("li")!;

  it("stay on the page below today's, read marks and all", async () => {
    serve(
      edition({ posts: [post("t", { title: "Today's post" })] }),
      savedEmpty,
      {
        body: {
          posts: [
            post("e", { title: "Read yesterday", read: true }),
            post("f", { title: "Skipped yesterday" }),
          ],
          next: null,
        },
      },
    );
    renderWithClient(<LearnPage />);
    await screen.findByText("Read yesterday");
    const list = within(screen.getByRole("tabpanel"))
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent?.replace(/ \(.*\)$/, ""));
    expect(list).toEqual([
      "Today's post",
      "Read yesterday",
      "Skipped yesterday",
    ]);
    expect(
      within(rowOf("Read yesterday")).getByText("Read"),
    ).toBeInTheDocument();
    expect(
      within(rowOf("Skipped yesterday")).queryByText("Read"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Show earlier posts" }),
    ).not.toBeInTheDocument();
  });

  it("come a page at a time", async () => {
    const user = userEvent.setup();
    const pages = [
      { posts: [post("e1", { title: "From yesterday" })], next: "2026-12-15" },
      { posts: [post("e2", { title: "From two days ago" })], next: null },
    ];
    let page = 0;
    const server = serve(edition({ posts: [] }), savedEmpty, () => ({
      body: pages[page++],
    }));
    renderWithClient(<LearnPage />);
    await screen.findByText("From yesterday");
    expect(screen.queryByText("From two days ago")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Show earlier posts" }),
    );
    await screen.findByText("From two days ago");
    const asked = server.fetchMock.mock.calls.map(([url]) => String(url));
    expect(asked).toContain("/api/v1/learn/earlier?before=2026-12-15");
    expect(
      screen.queryByRole("button", { name: "Show earlier posts" }),
    ).not.toBeInTheDocument();
  });
});
