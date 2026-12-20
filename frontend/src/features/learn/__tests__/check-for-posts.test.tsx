import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LearnPage } from "../LearnPage";
import { edition } from "./fixtures";
import { fakeServer, renderWithClient } from "./helpers";

const toasts = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));
vi.mock("sonner", () => toasts);

// The check runs as background work; this stands in for following it.
const work = vi.hoisted(() => ({
  run: vi.fn(),
  dismiss: vi.fn(),
  running: false,
  task: null as { id: string } | null,
  result: null as { added: number } | null,
}));
vi.mock("@/features/tasks/useResumableTask", () => ({
  useResumableTask: () => work,
}));

afterEach(() => {
  vi.unstubAllGlobals();
  Object.assign(work, { running: false, task: null, result: null });
  vi.clearAllMocks();
});

function open() {
  fakeServer({
    "GET /today": { body: edition() },
    "GET /saved": { body: { posts: [] } },
    "POST /seen": { status: 204 },
  });
  return renderWithClient(<LearnPage />);
}

describe("checking for new posts", () => {
  it("starts a check when pressed", async () => {
    const user = userEvent.setup();
    open();
    await user.click(
      await screen.findByRole("button", { name: "Check for new posts" }),
    );
    expect(work.run).toHaveBeenCalledTimes(1);
  });

  it("says it's checking, and can't be pressed twice", async () => {
    work.running = true;
    open();
    const button = await screen.findByRole("button", {
      name: /Checking the sources/,
    });
    expect(button).toBeDisabled();
    expect(
      screen.getByText(/Tailr is checking every source for new posts/),
    ).toBeInTheDocument();
  });

  it("says what it found once, then lets the next check start", async () => {
    const user = userEvent.setup();
    Object.assign(work, { task: { id: "t1" }, result: { added: 2 } });
    open();
    await vi.waitFor(() =>
      expect(toasts.toast).toHaveBeenCalledWith("2 new posts, at the top."),
    );
    expect(work.dismiss).toHaveBeenCalled();
    // Anything that re-draws the page must not say it again.
    const [change] = await screen.findAllByRole("button", {
      name: /Daily Read settings/,
    });
    await user.click(change!);
    expect(toasts.toast).toHaveBeenCalledTimes(1);
  });
});
