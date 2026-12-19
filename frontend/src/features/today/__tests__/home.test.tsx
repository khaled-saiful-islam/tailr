import { screen, within } from "@testing-library/react";
import { app } from "@/features/tracker/__tests__/fixtures";
import {
  fakeServer,
  renderWithClient,
} from "@/features/learn/__tests__/helpers";
import type { Application } from "@/features/tracker/api";
import { BriefView } from "../BriefView";
import { NOW, brief, demoBoard, match, settings } from "./fixtures";

// The generated client keeps the fetch it was made with; this one asks the fake server.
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

const momentum = (done: number) => ({
  goal: {
    target: 5,
    done,
    week_start: "2026-10-05",
    week_end: "2026-10-11",
    days_left: 6,
  },
  streak: { current: 2, best: 5, checked_today: true, week: [] },
  funnel: {},
});

const yesterday = brief([], {
  local_date: "2026-10-04",
  stats: { below_bar: true },
});

function home({
  board,
  today = { brief: yesterday, next_brief_at: "2026-10-06T07:30:00" },
  jobs = [match(89, {}, { title: "Generative AI Engineer" }), match(67)],
}: {
  board: Application[] | { status: number };
  today?: object | { status: number };
  jobs?: ReturnType<typeof match>[];
}) {
  const answer = (body: unknown) =>
    body && typeof body === "object" && "status" in body
      ? (body as { status: number })
      : { body };
  fakeServer({
    "GET /api/v1/briefs/today": answer(
      "status" in today
        ? today
        : { radar_ready: true, profile_ready: true, ...today },
    ),
    "GET /api/v1/applications": answer(
      Array.isArray(board) ? { items: board } : board,
    ),
    "GET /api/v1/matches": {
      body: { items: jobs, total: jobs.length, counts: {}, kept_days: 14 },
    },
    "GET /api/v1/radar": { body: { exists: true, settings: settings() } },
    "GET /api/v1/momentum": {
      body: momentum(Array.isArray(board) && board.length ? 1 : 0),
    },
    "GET /news": {
      body: { state: "building", total: 0, unseen: 0, unread: 0, posts: [] },
    },
  });
  renderWithClient(<BriefView />);
}

const region = (name: string) => screen.getByRole("region", { name });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Home, at a glance", () => {
  it("leads with what needs you, each with its one action", async () => {
    home({ board: demoBoard() });
    const title = await screen.findByText("3 things");
    expect(title.closest("h1")).toHaveTextContent("3 things need you today.");
    const needs = region("Needs you now");
    const rows = within(needs).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(
      within(rows[0]!).getByRole("link", { name: /Draft a note/ }),
    ).toHaveAttribute("href", "/applications/gajah");
    expect(
      within(rows[2]!).getByRole("link", { name: /Check and send/ }),
    ).toHaveAttribute("href", "/applications/teratai");
  });

  it("counts My applications by stage, naming the companies", async () => {
    home({ board: demoBoard() });
    const pipe = region("My applications");
    expect(await within(pipe).findByText("Rimbun Retail")).toBeInTheDocument();
    expect(pipe).toHaveTextContent("Preparing: 1 application");
    expect(pipe).toHaveTextContent("Offer: 1 application");
    expect(pipe).toHaveTextContent("Interview: 1 application");
    expect(pipe).toHaveTextContent("5 applications.");
  });

  it("shows the best open jobs, leaving out ones already on My applications", async () => {
    home({
      board: demoBoard(),
      jobs: [match(93), match(89, {}, { title: "Generative AI Engineer" })],
    });
    const matches = region("New matches");
    expect(
      await within(matches).findByRole("link", {
        name: "Generative AI Engineer",
      }),
    ).toHaveAttribute("href", "/jobs/m89");
    expect(within(matches).queryByText("Job 93")).not.toBeInTheDocument();
  });

  it("offers a good next step when nothing needs you", async () => {
    home({
      board: [
        app("rimbun", {
          stage: "saved",
          job: { ...app("x").job, company: "Rimbun Retail" },
        }),
      ],
    });
    expect(
      await screen.findByText("Prepare your application for Rimbun Retail"),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Nothing needs you today.",
    );
    expect(screen.getByRole("link", { name: "Prepare" })).toHaveAttribute(
      "href",
      "/applications/rimbun",
    );
  });

  it("gives a new account its first steps and what's coming", async () => {
    home({
      board: [],
      jobs: [],
      today: { brief: null, next_brief_at: "2026-10-08T07:30:00" },
    });
    const steps = await screen.findByRole("region", {
      name: "Before Thursday",
    });
    expect(
      within(steps).getByRole("link", { name: "Open my profile" }),
    ).toHaveAttribute("href", "/profile");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Your first search runs Thursday at 7:30 am.",
    );
    expect(
      within(region("New matches")).getByText(
        "Your first matches arrive Thursday at 7:30 am, best match first.",
      ),
    ).toBeInTheDocument();
    expect(
      within(region("My applications")).getByRole("button", {
        name: /Add a job by link/,
      }),
    ).toBeInTheDocument();
  });

  it("has no weekly goal or streak", async () => {
    home({
      board: [],
      jobs: [],
      today: { brief: null, next_brief_at: "2026-10-08T07:30:00" },
    });
    await screen.findByRole("region", { name: "Before Thursday" });
    expect(screen.queryByRole("region", { name: "This week" })).toBeNull();
    expect(
      screen.queryByText(/applications do you want to send each week/),
    ).toBeNull();
  });

  it("says when the day can't load, and still shows what did", async () => {
    home({ board: { status: 500 }, today: { status: 500 } });
    expect(
      await screen.findByText("Tailr couldn't load your day."),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Tailr couldn't check your job search."),
    ).toBeInTheDocument();
    expect(
      within(region("New matches")).getByRole("link", {
        name: "Generative AI Engineer",
      }),
    ).toBeInTheDocument();
  });
});
