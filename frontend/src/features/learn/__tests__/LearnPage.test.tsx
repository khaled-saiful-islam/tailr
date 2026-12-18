import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LearnPage } from "../LearnPage";
import { edition, post } from "./fixtures";
import { fakeServer, renderWithClient } from "./helpers";

afterEach(() => vi.unstubAllGlobals());

const savedEmpty = { body: { posts: [] } };

function serve(today: object, saved: object = savedEmpty) {
  return fakeServer({ "GET /today": { body: today }, "GET /saved": saved });
}

const heading = () => screen.getByRole("heading", { level: 1 });

/** Let time pass, with React told about whatever it changes. */
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("Learn's page", () => {
  it("leads with today's count, who it's for, and the posts", async () => {
    serve(edition());
    renderWithClient(<LearnPage />);
    await waitFor(() =>
      expect(heading()).toHaveTextContent("2 things for you today."),
    );
    expect(
      screen.getByText(/Picked for a Staff Nurse who uses AI at work\./),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Today 2/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const list = screen.getByRole("tabpanel");
    expect(within(list).getAllByRole("article")).toHaveLength(2);
  });

  it("says one thing, not one things", async () => {
    serve(edition({ posts: [post("a")] }));
    renderWithClient(<LearnPage />);
    await waitFor(() =>
      expect(heading()).toHaveTextContent("1 thing for you today."),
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
      name: /Change what you see/,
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
      screen.queryByRole("button", { name: /Change what you see/ }),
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
    await waitFor(() =>
      expect(heading()).toHaveTextContent("2 things for you today."),
    );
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
        expect(heading()).toHaveTextContent("2 things for you today."),
      );
      const settled = server.count("GET /today");
      await wait(9000);
      expect(server.count("GET /today")).toBe(settled);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("today's mix", () => {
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
    const [hot] = await screen.findAllByRole("button", {
      name: /Hot right now 1/,
    });
    await user.click(hot!);
    expect(hot).toHaveAttribute("aria-pressed", "true");
    const list = screen.getByRole("tabpanel");
    expect(within(list).getByText("Hot post")).toBeInTheDocument();
    expect(within(list).queryByText("Learning post")).not.toBeInTheDocument();

    const [all] = screen.getAllByRole("button", { name: /All 2/ });
    await user.click(all!);
    expect(within(list).getByText("Learning post")).toBeInTheDocument();
  });

  it("tells the server the posts have been seen, and keeps their New mark", async () => {
    const server = fakeServer({
      "GET /today": {
        body: edition({ posts: [post("a", { title: "Fresh", new: true })] }),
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
});
