import { screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router";
import type { MatchDetail } from "../api";
import { JobDetailPage } from "../JobDetailPage";
import { detail, fakeApi, renderPage } from "./helpers";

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

function openJob(overrides: Partial<MatchDetail> = {}) {
  fakeApi({
    "GET /matches/m1": { body: detail(overrides) },
    "GET /radar": {
      body: { exists: true, settings: { min_fit: 70 }, version: 1 },
    },
  });
  renderPage(
    <Routes>
      <Route path="/jobs/:matchId" element={<JobDetailPage />} />
    </Routes>,
    "/jobs/m1",
  );
}

describe("a job's page", () => {
  it("prints the match large, with your minimum marked on the tape", async () => {
    openJob({ score: 88 });
    await screen.findByRole("heading", { level: 1, name: "Job m1" });
    expect(
      screen.getByRole("img", { name: "88% match, great match" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Your minimum: 70%")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /prepare my application/i }),
    ).toBeInTheDocument();
  });

  it("lays the match open part by part, with what's missing", async () => {
    openJob({
      parts: { skills: 36, role: 100, experience: 85, location: 100, pay: 70 },
      review: {
        headline: "A stretch: no computer vision yet.",
        why: ["You list PyTorch."],
        matched: [],
        missing: [],
        gaps: [
          {
            text: "No computer vision.",
            kind: "skill",
            tip: "A small vision project would help.",
          },
        ],
      },
    });
    const section = await screen.findByRole("region", {
      name: "How well you match",
    });
    expect(within(section).getByText("Tailr's take")).toBeInTheDocument();
    expect(
      within(section).getByText("A stretch: no computer vision yet."),
    ).toBeInTheDocument();
    const skills = within(section).getByText("Skills").parentElement!;
    expect(skills).toHaveTextContent("36% (low)");
    expect(
      within(section).getByText("Job title").parentElement,
    ).toHaveTextContent("100%");
    expect(within(section).getByText("No computer vision")).toBeInTheDocument();
    expect(
      within(section).getByText("A small vision project would help."),
    ).toBeInTheDocument();
  });

  it("counts the skills you have against what they ask for", async () => {
    openJob({
      requirements: [
        { skill: "Python", have: true },
        { skill: "Rust", have: false },
      ],
    });
    const section = await screen.findByRole("region", {
      name: "What they ask for",
    });
    expect(section).toHaveTextContent("1 of 2 in your profile");
    expect(within(section).getByText("Rust").closest("div")).toHaveTextContent(
      "Not in your profile",
    );
  });

  it("stamps the day you applied", async () => {
    openJob({
      application: {
        id: "app-1",
        stage: "applied",
        applied_at: "2026-12-08T09:00:00Z",
      },
    });
    expect(await screen.findByText("8 Dec")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "See it in Applications" }),
    ).toHaveAttribute("href", "/applications/app-1");
  });

  it("says when the job can't be opened, with a way back", async () => {
    fakeApi({});
    renderPage(
      <Routes>
        <Route path="/jobs/:matchId" element={<JobDetailPage />} />
      </Routes>,
      "/jobs/gone",
    );
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to jobs" })).toHaveAttribute(
      "href",
      "/jobs",
    );
  });
});
