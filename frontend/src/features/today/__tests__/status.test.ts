import { describe, expect, it } from "vitest";
import { needsYou } from "@/features/tracker/next";
import {
  firstMatchesTitle,
  firstStepsTitle,
  goodLine,
  homeHeadline,
  homeLede,
  jobMeta,
  openJobs,
  scheduleLine,
  searchSummary,
  searchTicket,
  sourcesLine,
  stepLine,
  type DayFacts,
  type Headline,
} from "../status";
import { whenLabel } from "../when";
import { NOW, brief, demoBoard, match, settings } from "./fixtures";

const text = (h: Headline) => `${h.before}${h.mark}${h.after}`;

function facts(over: Partial<DayFacts> = {}): DayFacts {
  return {
    needs: [],
    brief: brief(),
    radarReady: true,
    nextAt: "2026-10-06T07:30:00",
    best: null,
    ...over,
  };
}

const yesterday = brief([], {
  local_date: "2026-10-04",
  created_at: "2026-10-04T07:30:00",
  finished_at: "2026-10-04T07:31:00",
  stats: {
    below_bar: true,
    sources: { linkedin: { status: "ok" }, jobstreet: { status: "failed" } },
  },
});

describe("Home's headline", () => {
  it("leads with what needs you, the count on the highlighter", () => {
    const needs = needsYou(demoBoard(), NOW);
    const headline = homeHeadline(facts({ needs }), NOW);
    expect(headline.mark).toBe("3 things");
    expect(text(headline)).toBe("3 things need you today.");
    expect(text(homeHeadline(facts({ needs: needs.slice(0, 1) }), NOW))).toBe(
      "1 thing needs you today.",
    );
  });

  it("asks for search settings first, and names the first search before it runs", () => {
    expect(text(homeHeadline(facts({ radarReady: false }), NOW))).toBe(
      "Tell Tailr what job you want.",
    );
    const first = homeHeadline(facts({ brief: null }), NOW);
    expect(first.mark).toBe("tomorrow at 7:30 am.");
    expect(text(first)).toBe("Your first search runs tomorrow at 7:30 am.");
    expect(text(homeHeadline(facts({ brief: null, nextAt: null }), NOW))).toBe(
      "Let's find your first jobs.",
    );
  });

  it("states the search when nothing needs you", () => {
    expect(
      text(
        homeHeadline(facts({ brief: brief([], { status: "building" }) }), NOW),
      ),
    ).toBe("Searching for new jobs.");
    expect(
      text(
        homeHeadline(facts({ brief: brief([], { status: "failed" }) }), NOW),
      ),
    ).toBe("The search didn't finish.");
    expect(
      text(homeHeadline(facts({ brief: brief([match(90), match(80)]) }), NOW)),
    ).toBe("2 new jobs today.");
    expect(text(homeHeadline(facts({ brief: yesterday }), NOW))).toBe(
      "Nothing needs you today.",
    );
  });
});

describe("the line under the headline", () => {
  it("sums up what needs you", () => {
    const needs = needsYou(demoBoard(), NOW);
    expect(homeLede(facts({ needs }), NOW)).toBe(
      "Your Teratai Bank application is ready to send, and two applications need a quick update from you.",
    );
  });

  it("points at the best open job on a quiet day", () => {
    const best = match(
      89,
      {},
      { title: "Generative AI Engineer", company: "Merdeka Health" },
    );
    expect(homeLede(facts({ brief: yesterday, best }), NOW)).toBe(
      "No new jobs yesterday. Your best open match is Generative AI Engineer at Merdeka Health, a 89% match.",
    );
    expect(homeLede(facts({ brief: yesterday }), NOW)).toBe(
      "No new jobs yesterday. Tailr looks again tomorrow at 7:30 am.",
    );
  });

  it("explains the other states", () => {
    expect(homeLede(facts({ brief: null }), NOW)).toContain("Until then");
    expect(homeLede(facts({ radarReady: false }), NOW)).toContain(
      "Set your search once",
    );
    expect(
      homeLede(facts({ brief: brief([], { status: "building" }) }), NOW),
    ).toContain("keep using Tailr");
    expect(
      homeLede(
        facts({ brief: brief([match(90), match(75)], { stats: { good: 2 } }) }),
        NOW,
      ),
    ).toBe("Both are good matches.");
  });

  it("is honest about how good the new jobs are", () => {
    expect(goodLine(0, 3)).toContain("None is a strong match yet");
    expect(goodLine(3, 3)).toBe("All 3 are good matches.");
    expect(goodLine(1, 1)).toBe("It's a good match.");
    expect(goodLine(1, 4)).toBe("1 is a good match.");
    expect(goodLine(2, 4)).toBe("2 are good matches.");
  });
});

describe("the search ticket", () => {
  const options = { minFit: 60, countInHeadline: false, radarReady: true };

  it("says why there were no new jobs, and which site was down", () => {
    expect(searchTicket(yesterday, options, NOW)).toEqual({
      title: "No new jobs yesterday",
      lines: [
        "None of Sunday's jobs reached your 60% minimum match.",
        "JobStreet couldn't be reached, so only LinkedIn was searched.",
      ],
    });
  });

  it("doesn't repeat a count the headline already gives", () => {
    const found = brief([match(90)], { stats: { good: 1 } });
    expect(searchTicket(found, options, NOW).title).toBe("1 new job today");
    expect(
      searchTicket(found, { ...options, countInHeadline: true }, NOW).title,
    ).toBe("Today's search");
  });

  it("covers no settings, no search yet, a running search and a failed one", () => {
    expect(
      searchTicket(null, { ...options, radarReady: false }, NOW).title,
    ).toBe("No search set up yet");
    expect(searchTicket(null, options, NOW).title).toBe("Don't want to wait?");
    const running = brief([], {
      status: "building",
      stage: "reading",
      stats: { found: 44 },
    });
    expect(searchTicket(running, options, NOW).lines[0]).toBe(
      "Step 2 of 4: reading each job ad (44 found).",
    );
    const failed = brief([], {
      status: "failed",
      error: "LinkedIn timed out.",
    });
    expect(searchTicket(failed, options, NOW)).toEqual({
      title: "The search didn't finish",
      lines: ["LinkedIn timed out.", "Try again in a moment."],
    });
  });

  it("names sites that couldn't be reached", () => {
    expect(
      sourcesLine({
        sources: {
          linkedin: { status: "failed" },
          jobstreet: { status: "failed" },
        },
      }),
    ).toBe(
      "LinkedIn and JobStreet couldn't be reached, so nothing was searched.",
    );
    expect(sourcesLine({ sources: { linkedin: { status: "ok" } } })).toBeNull();
    // A site that's switched off wasn't searched, so it's never named.
    expect(
      sourcesLine({
        sources: {
          linkedin: { status: "failed" },
          jobstreet: { status: "off" },
        },
      }),
    ).toBe("LinkedIn couldn't be reached, so nothing was searched.");
    expect(sourcesLine({})).toBeNull();
    expect(stepLine(brief([], { stage: "unknown" }))).toBe(
      "Step 1 of 4: searching LinkedIn and Jooble.",
    );
  });

  it("says when the daily search runs", () => {
    expect(scheduleLine(settings())).toBe("Every weekday at 7:30 am");
    expect(scheduleLine(settings({ brief_days: [0, 1, 2, 3, 4, 5, 6] }))).toBe(
      "Every day at 7:30 am",
    );
    expect(scheduleLine(settings({ brief_days: [4, 0, 2] }))).toBe(
      "Every Monday, Wednesday and Friday at 7:30 am",
    );
    expect(scheduleLine(settings({ paused: true }))).toBe(
      "Your daily search is paused.",
    );
  });

  it("sums up what Tailr searches for", () => {
    expect(searchSummary(settings())).toBe(
      "AI Engineer, Machine Learning Engineer and MLOps Engineer roles, anywhere in Malaysia, from RM 9,000 a month.",
    );
    expect(
      searchSummary(
        settings({
          roles: ["Staff Nurse"],
          anywhere: false,
          places: ["Penang"],
          salary_min: null,
        }),
      ),
    ).toBe("Staff Nurse jobs, in Penang.");
    expect(searchSummary(settings({ roles: [] }))).toContain("Choose the jobs");
  });
});

describe("jobs on Home", () => {
  it("keeps the open jobs, best first, without saved, skipped or tracked ones", () => {
    const jobs = [
      match(67),
      match(93, { status: "saved" }),
      match(88, { status: "seen" }),
      match(89),
      match(50, { status: "dismissed" }),
      match(76, { status: "seen" }),
    ];
    expect(openJobs(jobs, new Set(["m76"])).map((m) => m.score)).toEqual([
      89, 88, 67,
    ]);
  });

  it("says where, how and what it pays in one line", () => {
    expect(
      jobMeta(match(1, {}, { salary_min: 11000, salary_max: 14000 }).job),
    ).toBe("Kuala Lumpur, hybrid. RM 11,000 to 14,000");
    expect(
      jobMeta(
        match(1, {}, { location: "Remote, Malaysia", work_mode: "remote" }).job,
      ),
    ).toBe("Remote in Malaysia. Pay not listed");
    expect(
      jobMeta(
        match(
          1,
          {},
          {
            location: "Bayan Lepas, Penang",
            work_mode: "onsite",
            salary_text: "RM 5,000 – RM 6,000",
          },
        ).job,
      ),
    ).toBe("Bayan Lepas, on-site. RM 5,000 to RM 6,000");
    expect(
      jobMeta(
        match(1, {}, { location: null, work_mode: null, salary_min: 8000 }).job,
      ),
    ).toBe("From RM 8,000");
  });

  it("says when the first jobs come", () => {
    expect(firstMatchesTitle(false, "2026-10-06T07:30:00", NOW)).toBe(
      "Your first matches arrive tomorrow at 7:30 am, best match first.",
    );
    expect(firstMatchesTitle(true, null, NOW)).toContain(
      "No open jobs right now",
    );
    expect(firstStepsTitle("2026-10-08T07:30:00", NOW)).toBe("Before Thursday");
    expect(firstStepsTitle("2026-10-05T19:00:00", NOW)).toBe(
      "Before your first search",
    );
    expect(firstStepsTitle(null, NOW)).toBe("Before your first search");
  });

  it("names the day of older searches", () => {
    expect(whenLabel("2026-10-04T12:00:00", NOW)).toBe("yesterday");
    expect(whenLabel("2026-10-02T12:00:00", NOW)).toBe("on Friday");
  });
});
