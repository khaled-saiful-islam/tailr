import { describe, expect, it } from "vitest";
import type { Brief, Match } from "@/features/brief/api";
import { headline, ledeLine, searchLine, whenLabel, whyLine } from "../status";

// Midday in Kuala Lumpur is the same calendar day in UTC, so this runs anywhere.
const NOW = new Date("2026-10-05T12:00:00+08:00");

function match(score: number, review: Partial<Match["review"]> = {}): Match {
  return {
    id: `m${score}`,
    score,
    parts: {},
    status: "new",
    origin: "brief",
    created_at: NOW.toISOString(),
    review: {
      headline: null,
      why: [],
      matched: [],
      missing: [],
      gaps: [],
      ...review,
    },
    job: {} as Match["job"],
  } as Match;
}

function brief(matches: Match[], stats: Record<string, unknown> = {}): Brief {
  return {
    id: "b1",
    status: "ready",
    stage: "done",
    trigger: "scheduled",
    local_date: "2026-10-05",
    created_at: "2026-10-05T10:00:00+08:00",
    finished_at: "2026-10-05T10:01:00+08:00",
    stats,
    error: null,
    matches,
  } as Brief;
}

describe("Home status", () => {
  it("states the count as the headline", () => {
    const b = brief([match(90), match(80), match(40)], { good: 2 });
    expect(headline(b, NOW)).toBe("3 new jobs today.");
    expect(headline(brief([match(90)]), NOW)).toBe("1 new job today.");
    expect(
      headline(
        { ...brief([match(90)]), finished_at: "2026-10-04T10:00:00+08:00" },
        NOW,
      ),
    ).toBe("1 new job yesterday.");
  });

  it("has a headline for no search yet, a running one, a failed one and an empty one", () => {
    expect(headline(null, NOW)).toBe("Let's find your first jobs.");
    expect(headline({ ...brief([]), status: "building" }, NOW)).toBe(
      "Searching for new jobs.",
    );
    expect(headline({ ...brief([]), status: "failed" }, NOW)).toBe(
      "The search didn't finish.",
    );
    expect(headline(brief([]), NOW)).toBe("No new jobs today.");
  });

  it("says how many match well, and when Tailr looks next, under the headline", () => {
    const b = brief([match(90), match(80), match(40)], { good: 2 });
    expect(ledeLine(b, "Thursday 7:30 am")).toBe(
      "2 are good matches. Next search Thursday 7:30 am.",
    );
    expect(ledeLine(brief([match(90), match(75)], { good: 2 }), null)).toBe(
      "Both are good matches.",
    );
    expect(ledeLine(brief([match(90), match(80), match(75)]), null)).toBe(
      "All 3 are good matches.",
    );
  });

  it("is honest when nothing matches well", () => {
    const b = brief([match(40)], { good: 0 });
    expect(ledeLine(b, null)).toBe(
      "None is a strong match yet. Have a look, or widen your search settings.",
    );
  });

  it("explains the other states in the line under the headline", () => {
    expect(ledeLine(null, null)).toContain("Search now");
    expect(ledeLine({ ...brief([]), status: "building" }, null)).toContain(
      "keep using Tailr",
    );
    expect(ledeLine(brief([]), "Monday 7:00 am")).toBe(
      "Nothing new matched since the last search. Next search Monday 7:00 am.",
    );
  });

  it("names the day of older searches", () => {
    expect(whenLabel("2026-10-04T12:00:00+08:00", NOW)).toBe("yesterday");
    expect(whenLabel("2026-10-02T12:00:00+08:00", NOW)).toBe("on Friday");
  });

  it("summarises the latest search in one line", () => {
    const b = brief([match(90)], { found: 59, new: 16 });
    expect(searchLine(b)).toBe(
      "Latest search: 59 jobs looked at, 16 new, 1 added to your Jobs page.",
    );
  });

  it("explains why a job suits you", () => {
    expect(whyLine(match(80, { headline: "Your RAG work fits." }))).toBe(
      "Your RAG work fits.",
    );
    expect(whyLine(match(80, { matched: ["Python", "SQL"] }))).toBe(
      "You have Python, SQL.",
    );
    expect(whyLine(match(80))).toBeNull();
  });
});
