import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { JobsPage } from "../JobsPage";
import { fakeApi, match, renderPage } from "./helpers";

// The app's client sends relative URLs; give it a base and the stubbed fetch.
vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  const { default: createClient } = await import("openapi-fetch");
  return {
    ...actual,
    api: createClient({
      baseUrl: "http://localhost",
      fetch: (request: Request) => globalThis.fetch(request),
    }),
  };
});

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

const radar = {
  exists: true,
  settings: { min_fit: 60, paused: false },
  version: 1,
  next_brief_at: "2026-12-21T23:30:00Z",
  searches: [],
  updated_at: null,
};

function today(overrides: object = {}) {
  return {
    brief: null,
    next_brief_at: "2026-12-21T23:30:00Z",
    radar_ready: true,
    profile_ready: true,
    ...overrides,
  };
}

function openJobs({
  items = [
    match("a", { score: 93, status: "new" }),
    match("b", {
      score: 45,
      parts: { skills: 36, role: 80, experience: 85, location: 60, pay: 70 },
    }),
  ],
  counts = { new: 1, seen: 1 } as Record<string, number>,
  todayBody = today(),
} = {}) {
  const server = fakeApi({
    "GET /matches": {
      body: { items, total: items.length, counts, kept_days: 14 },
    },
    "GET /briefs/today": { body: todayBody },
    "GET /radar": { body: radar },
  });
  renderPage(<JobsPage />, "/jobs");
  return server;
}

describe("the Jobs page", () => {
  it("leads with how many jobs are new, and prints each job's match", async () => {
    openJobs();
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "1 new job to look at.",
      }),
    ).toBeInTheDocument();

    const best = screen.getByRole("link", { name: "Job a" });
    expect(best).toHaveAttribute("href", "/jobs/a");
    const row = best.closest("li")!;
    expect(within(row).getByText("New")).toBeInTheDocument();
    expect(within(row).getByText("Great match")).toBeInTheDocument();
    expect(
      within(row).getByRole("img", { name: "93% match, great match" }),
    ).toBeInTheDocument();
    expect(within(row).getByText(/Tailr's take/)).toBeInTheDocument();
    expect(
      within(row).getByText(
        "Kuala Lumpur, hybrid. RM 12,000 to 16,000 a month",
      ),
    ).toBeInTheDocument();
  });

  it("names a part that drags a match down, under the minimum", async () => {
    openJobs();
    const below = await screen.findByRole("heading", {
      name: /Below your 60% minimum/,
    });
    expect(below).toBeInTheDocument();
    const row = screen.getByRole("link", { name: "Job b" }).closest("li")!;
    expect(within(row).getByText("Skills only 36%")).toBeInTheDocument();
  });

  it("filters to new jobs with the chips", async () => {
    const server = openJobs();
    const user = userEvent.setup();
    const chip = await screen.findByRole("button", { name: /^New/ });
    expect(chip).toHaveAttribute("aria-pressed", "false");
    await user.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    await waitFor(() =>
      expect(
        server.calls.some(
          (c) => c.path === "/matches" && c.query.includes("status=new"),
        ),
      ).toBe(true),
    );
  });

  it("says what a filter holds when it's empty", async () => {
    openJobs({ counts: { new: 1, seen: 1, saved: 0 } });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /^Saved/ }));
    expect(
      await screen.findByText(
        "Save jobs you like and they'll wait for you here.",
      ),
    ).toBeInTheDocument();
  });

  it("asks for a CV before anything else", async () => {
    openJobs({
      items: [],
      counts: {},
      todayBody: today({ profile_ready: false, radar_ready: false }),
    });
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Add your CV first.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add my CV" })).toHaveAttribute(
      "href",
      "/profile",
    );
    expect(
      screen.queryByRole("button", { name: "Find new jobs now" }),
    ).not.toBeInTheDocument();
  });

  it("shows when Tailr searches next, with the way to Search settings", async () => {
    openJobs();
    const ticket = await screen.findByRole("region", { name: "Next search" });
    expect(
      within(ticket).getByRole("link", { name: "Search settings" }),
    ).toHaveAttribute("href", "/preferences");
  });
});
