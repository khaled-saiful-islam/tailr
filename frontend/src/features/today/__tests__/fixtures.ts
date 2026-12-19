import type { Brief, Match } from "@/features/brief/api";
import type { RadarSettings } from "@/features/radar/api";
import { app } from "@/features/tracker/__tests__/fixtures";
import type { Application } from "@/features/tracker/api";

// Local times without an offset, so the words come out the same in any time zone.
// Monday 5 October 2026, midday.
export const NOW = new Date("2026-10-05T12:00:00");

export function match(
  score: number,
  over: Partial<Match> = {},
  job: Partial<Match["job"]> = {},
): Match {
  return {
    id: `m${score}`,
    score,
    parts: {},
    status: "new",
    origin: "brief",
    created_at: "2026-10-05T07:00:00",
    review: { headline: null, why: [], matched: [], missing: [], gaps: [] },
    job: {
      id: `job${score}`,
      source: "linkedin",
      url: "https://example.com",
      title: `Job ${score}`,
      company: `Company ${score}`,
      location: "Kuala Lumpur",
      work_mode: "hybrid",
      employment_type: null,
      posted_at: null,
      posted_text: null,
      salary_text: null,
      salary_min: null,
      salary_max: null,
      company_logo: null,
      applicants: null,
      ...job,
    },
    ...over,
  } as Match;
}

export function brief(matches: Match[] = [], over: Partial<Brief> = {}): Brief {
  return {
    id: "b1",
    status: "ready",
    stage: "done",
    trigger: "scheduled",
    local_date: "2026-10-05",
    created_at: "2026-10-05T07:30:00",
    finished_at: "2026-10-05T07:31:00",
    stats: {},
    error: null,
    matches,
    ...over,
  } as Brief;
}

export function settings(over: Partial<RadarSettings> = {}): RadarSettings {
  return {
    roles: ["AI Engineer", "Machine Learning Engineer", "MLOps Engineer"],
    anywhere: true,
    places: [],
    work_modes: ["hybrid"],
    employment_types: ["full_time"],
    seniority: ["senior"],
    salary_min: 9000,
    include_no_salary: true,
    must_have: [],
    exclude_keywords: [],
    exclude_companies: [],
    freshness_days: 7,
    min_fit: 60,
    sources: ["linkedin", "jobstreet"],
    brief_time: "07:30",
    brief_days: [0, 1, 2, 3, 4],
    email_brief: false,
    paused: false,
    ...over,
  };
}

const job = (title: string, company: string) =>
  ({ ...app("x").job, title, company }) as Application["job"];

/** The demo's board, as of NOW: one to follow up, one interview to report, one to send. */
export function demoBoard(): Application[] {
  return [
    app("teratai", {
      stage: "preparing",
      kit_status: "ready",
      score: 93,
      match_id: "m93",
      job: job("Senior AI Engineer", "Teratai Bank"),
    }),
    app("gajah", {
      stage: "applied",
      applied_at: "2026-09-25T10:00:00",
      follow_up_due_at: "2026-10-02T10:00:00",
      job: job("Lead Machine Learning Engineer", "Gajah Logistics"),
    }),
    app("telco", {
      stage: "interview",
      next_step: "Technical interview",
      next_step_at: "2026-10-01T10:00:00",
      job: job("Machine Learning Engineer, Search", "Nusantara Telco"),
    }),
    app("rimbun", {
      stage: "saved",
      created_at: "2026-09-30T10:00:00",
      job: job("Data Scientist", "Rimbun Retail"),
    }),
    app("seri", {
      stage: "offer",
      job: job("AI Engineer, GenAI Platform", "Seri Cloud"),
    }),
  ];
}
