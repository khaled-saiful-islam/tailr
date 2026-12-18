import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PiecePage } from "../PiecePage";
import { stepOf } from "../steps";
import { stop } from "../audio";
import { explainer, lab } from "./fixtures";
import { fakeAudio, fakeServer, renderAt } from "./helpers";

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
});

async function openPage(
  kind: "explainer" | "lab",
  routes: Record<string, object>,
  path = `/learn/a/${kind}`,
) {
  const user = userEvent.setup(
    vi.isFakeTimers() ? { advanceTimers: vi.advanceTimersByTime } : {},
  );
  const server = fakeServer({
    ...routes,
  });
  renderAt(path, "/learn/:postId/:kind", <PiecePage />);
  return { user, server };
}

describe("the lab page", () => {
  it("says it's writing, then shows the lab once it's ready, and stops checking", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const writing = lab({ status: "writing", content: null });
    const { server } = await openPage("lab", {
      "POST /posts/a/pieces": { status: 202, body: writing },
      "GET /pieces/lab-1": { body: writing },
    });
    expect(
      await screen.findByText("Tailr is writing your lab. About 20 seconds."),
    ).toBeInTheDocument();
    expect(server.calls.find((c) => c.method === "POST")?.body).toEqual({
      kind: "lab",
    });

    server.set("GET /pieces/lab-1", { body: lab() });
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(
      await screen.findByText("Turn a messy rota into a clean one."),
    ).toBeInTheDocument();
    const checks = server.count("GET /pieces/lab-1");
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(server.count("GET /pieces/lab-1")).toBe(checks);
  });

  it("shows the goal, what you need and what it costs, the steps, the checks and the interview line", async () => {
    const { user } = await openPage("lab", {
      "POST /posts/a/pieces": { body: lab() },
      "GET /pieces/lab-1": { body: lab() },
    });
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    await screen.findByText("Turn a messy rota into a clean one.");
    expect(
      screen.getByText("Written for Nursing · Using AI at work"),
    ).toBeInTheDocument();

    const need = screen.getByRole("region", { name: "What you need" });
    expect(within(need).getByText("Free")).toBeInTheDocument();
    expect(within(need).getByText("Free plan")).toBeInTheDocument();
    expect(within(need).getByText("Paid")).toBeInTheDocument();

    const steps = screen.getByRole("region", { name: "Steps" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(4);
    expect(within(steps).getByText("Step 4:")).toBeInTheDocument();
    await user.click(
      within(steps).getByRole("button", { name: "Copy code for step 4" }),
    );
    expect(writeText).toHaveBeenCalledWith("print(len(rows))");

    const check = screen.getByRole("region", {
      name: "Check your result",
    });
    const box = within(check).getByRole("checkbox", {
      name: "No duplicate names.",
    });
    await user.click(box);
    expect(box).toBeChecked();

    expect(screen.getByText(/Say you cleaned a rota/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Assistant docs/ }),
    ).toHaveAttribute("href", "https://example.org/docs");
    expect(screen.getByText(/Checked on 16 December 2026/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Listen/ }),
    ).not.toBeInTheDocument();
  });

  it("says when the lab couldn't be written, and tries again", async () => {
    const failed = lab({
      status: "failed",
      content: null,
      error: "The writing service is busy.",
    });
    const { user, server } = await openPage("lab", {
      "POST /posts/a/pieces": { body: failed },
      "GET /pieces/lab-1": { body: failed },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The writing service is busy.",
    );
    server.set("POST /posts/a/pieces", { body: lab() });
    server.set("GET /pieces/lab-1", { body: lab() });
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText("Turn a messy rota into a clean one."),
    ).toBeInTheDocument();
    expect(server.count("POST /posts/a/pieces")).toBe(2);
  });

  it("says why it couldn't start, in the server's words", async () => {
    await openPage("lab", {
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

  it("takes a report of a mistake and hides the lab", async () => {
    const { user, server } = await openPage("lab", {
      "POST /posts/a/pieces": { body: lab() },
      "GET /pieces/lab-1": { body: lab() },
      "POST /pieces/lab-1/report": { status: 204 },
    });
    await user.click(
      await screen.findByRole("button", { name: "Report a mistake" }),
    );
    await user.type(
      screen.getByLabelText("What's wrong? (optional)"),
      "Step 3 fails",
    );
    expect(screen.getByText(/12 of 500 letters/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send report" }));
    expect(
      await screen.findByText("Thanks for telling us."),
    ).toBeInTheDocument();
    expect(server.calls.at(-1)).toEqual({
      method: "POST",
      path: "/pieces/lab-1/report",
      body: { note: "Step 3 fails" },
    });
    expect(screen.getByRole("link", { name: "Back to Learn" })).toHaveAttribute(
      "href",
      "/learn",
    );
  });

  it("can cancel a report, and sends no note when none is typed", async () => {
    const { user, server } = await openPage("lab", {
      "POST /posts/a/pieces": { body: lab() },
      "GET /pieces/lab-1": { body: lab() },
      "POST /pieces/lab-1/report": { status: 204 },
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

describe("the explainer page", () => {
  it("labels the example as an example and lists the key points", async () => {
    await openPage("explainer", {
      "POST /posts/a/pieces": { body: explainer() },
      "GET /pieces/exp-1": { body: explainer() },
    });
    expect(
      await screen.findByText("A helper inside your spreadsheet."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "What a spreadsheet assistant is",
      }),
    ).toBeInTheDocument();
    const example = screen.getByRole("region", { name: "Example" });
    expect(
      within(example).getByText(
        "An illustration from nursing, not a real case.",
      ),
    ).toBeInTheDocument();
    const points = screen.getByRole("region", { name: "Key points" });
    expect(within(points).getAllByRole("listitem")).toHaveLength(3);
  });

  it("can be heard in Tailr's voice", async () => {
    const { played } = fakeAudio();
    const { user } = await openPage("explainer", {
      "POST /posts/a/pieces": { body: explainer() },
      "GET /pieces/exp-1": { body: explainer() },
    });
    await user.click(
      await screen.findByRole("button", { name: "Listen to this explainer" }),
    );
    expect(played).toEqual(["/api/v1/learn/pieces/exp-1/audio?v=2"]);
  });

  it("links to the original and to the lab", async () => {
    await openPage("explainer", {
      "POST /posts/a/pieces": { body: explainer() },
      "GET /pieces/exp-1": { body: explainer() },
    });
    expect(
      await screen.findByRole("link", { name: /Read the original/ }),
    ).toHaveAttribute("href", "https://example.org/docs");
    expect(
      screen.getByRole("link", { name: "Try the 30-min lab" }),
    ).toHaveAttribute("href", "/learn/a/lab");
  });
});

describe("while it's being written", () => {
  it("shows each step of the work and which one it's on", async () => {
    tasks.items = [
      { link: "/learn/a/lab", status: "running", stage: "Writing your lab" },
    ];
    const writing = lab({ status: "writing", content: null });
    await openPage("lab", {
      "POST /posts/a/pieces": { status: 202, body: writing },
      "GET /pieces/lab-1": { body: writing },
    });
    const current = await screen.findByText("Writing your lab", {
      selector: "span",
    });
    await waitFor(() =>
      expect(current.closest("li")).toHaveAttribute("aria-current", "step"),
    );
  });

  it("reads the step from the work's stage", () => {
    expect(stepOf(undefined)).toBe(0);
    expect(stepOf("Reading the post")).toBe(0);
    expect(stepOf("Writing your explainer")).toBe(1);
    expect(stepOf("Fixing what the check found")).toBe(1);
    expect(stepOf("Checking every step against the sources")).toBe(2);
  });
});

describe("a page that doesn't exist", () => {
  it("goes back to Learn for an unknown kind", async () => {
    await openPage("lab", {}, "/learn/a/podcast");
    expect(await screen.findByText("Somewhere else")).toBeInTheDocument();
  });
});
