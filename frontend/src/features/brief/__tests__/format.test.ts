import type { Match } from "../api";
import {
  foundLabel,
  jobLine,
  jobsHeadline,
  jobsLede,
  lowestPart,
  payLabel,
  placeLabel,
  placeLine,
  sentence,
  sourceLabel,
  splitAtBar,
  whereAndPay,
} from "../format";

const job = (overrides: Partial<Match["job"]>): Match["job"] =>
  ({
    salary_min: null,
    salary_max: null,
    salary_text: null,
    ...overrides,
  }) as Match["job"];

describe("brief formatting", () => {
  it("shortens locations to the place people say", () => {
    expect(placeLabel("Petaling Jaya, Selangor, Malaysia")).toBe(
      "Petaling Jaya",
    );
    expect(placeLabel("Federal Territory of Kuala Lumpur, Malaysia")).toBe(
      "Kuala Lumpur",
    );
    expect(
      placeLabel("WP. Kuala Lumpur, Federal Territory of Kuala Lumpur"),
    ).toBe("Kuala Lumpur");
    expect(placeLabel(null)).toBeNull();
  });

  it("writes pay in ringgit a month", () => {
    expect(payLabel(job({ salary_min: 9000, salary_max: 12000 }))).toBe(
      "RM 9,000 to 12,000 a month",
    );
    expect(payLabel(job({ salary_min: 5000, salary_max: 5000 }))).toBe(
      "RM 5,000 a month",
    );
    expect(payLabel(job({ salary_text: "Competitive" }))).toBe("Competitive");
    expect(payLabel(job({}))).toBeNull();
  });

  it("drops trailing punctuation so we can add our own", () => {
    expect(sentence("No Rust experience.. ")).toBe("No Rust experience");
  });

  it("names sources", () => {
    expect(sourceLabel("jobstreet")).toBe("JobStreet");
  });
});

describe("when a job reached your list", () => {
  const now = new Date(2026, 9, 5, 9, 30);
  const at = (days: number, hour = 8) =>
    new Date(2026, 9, 5 - days, hour).toISOString();

  it("counts calendar days", () => {
    expect(foundLabel({ created_at: at(0), origin: "brief" }, now)).toBe(
      "Found today",
    );
    expect(foundLabel({ created_at: at(1, 23), origin: "brief" }, now)).toBe(
      "Found yesterday",
    );
    expect(foundLabel({ created_at: at(3), origin: "brief" }, now)).toBe(
      "Found 3 days ago",
    );
  });

  it("says Added for jobs you added yourself", () => {
    expect(foundLabel({ created_at: at(2), origin: "pasted" }, now)).toBe(
      "Added 2 days ago",
    );
  });
});

describe("a job's one-line summary", () => {
  it("joins company, place and pay, skipping what's missing", () => {
    expect(
      jobLine(
        job({
          company: "Grab",
          location: "Petaling Jaya, Selangor, Malaysia",
          salary_min: 9000,
          salary_max: 12000,
        }),
      ),
    ).toBe("Grab · Petaling Jaya · RM 9,000 to 12,000 a month");
    expect(jobLine(job({ company: "Grab", location: null }))).toBe("Grab");
  });
});

describe("splitting jobs at the minimum match", () => {
  const match = (id: string, score: number) => ({ id, score }) as Match;

  it("puts jobs at or above the bar first, each side best first", () => {
    const { good, other } = splitAtBar(
      [match("a", 55), match("b", 90), match("c", 60), match("d", 72)],
      60,
    );
    expect(good.map((m) => m.id)).toEqual(["b", "d", "c"]);
    expect(other.map((m) => m.id)).toEqual(["a"]);
  });

  it("leaves the input as it was", () => {
    const items = [match("a", 10), match("b", 90)];
    splitAtBar(items, 50);
    expect(items.map((m) => m.id)).toEqual(["a", "b"]);
  });
});

describe("where and pay on a row", () => {
  it("joins the place and the way of working, then the pay", () => {
    const where = job({
      location: "Cyberjaya, Selangor, Malaysia",
      work_mode: "hybrid",
      salary_min: 9000,
      salary_max: 12000,
    });
    expect(placeLine(where)).toBe("Cyberjaya, hybrid");
    expect(whereAndPay(where)).toBe(
      "Cyberjaya, hybrid. RM 9,000 to 12,000 a month",
    );
  });

  it("says when pay isn't listed, and copes without a place", () => {
    expect(whereAndPay(job({ location: null, work_mode: "remote" }))).toBe(
      "Remote. Pay not listed",
    );
    expect(whereAndPay(job({ location: null }))).toBe("Pay not listed");
  });
});

describe("the part that drags a match down", () => {
  it("names the lowest part when it's below 60", () => {
    expect(
      lowestPart({ skills: 36, role: 100, pay: 70, similarity: 10 }),
    ).toEqual({ key: "skills", label: "Skills", value: 36 });
  });

  it("stays quiet when every part is fine", () => {
    expect(lowestPart({ skills: 80, role: 60, pay: 90 })).toBeNull();
    expect(lowestPart({})).toBeNull();
  });
});

describe("the Jobs headline", () => {
  const base = {
    total: 12,
    fresh: 3,
    profileReady: true,
    searchReady: true,
    searchedBefore: true,
    keptDays: 14,
  };

  it("leads with new jobs, then with how many there are", () => {
    expect(jobsHeadline(base)).toEqual(["", "3 new jobs", " to look at."]);
    expect(jobsHeadline({ ...base, fresh: 1 })).toEqual([
      "",
      "1 new job",
      " to look at.",
    ]);
    expect(jobsHeadline({ ...base, fresh: 0 })).toEqual([
      "",
      "12 jobs",
      ", best match first.",
    ]);
  });

  it("says what to do first when there's nothing to show", () => {
    const none = { ...base, total: 0, fresh: 0 };
    expect(jobsHeadline({ ...none, profileReady: false }).join("")).toBe(
      "Add your CV first.",
    );
    expect(jobsHeadline({ ...none, searchReady: false }).join("")).toBe(
      "Tell Tailr what job you want.",
    );
    expect(jobsHeadline(none).join("")).toBe("No jobs from the last 14 days.");
    expect(jobsHeadline({ ...none, searchedBefore: false }).join("")).toBe(
      "No jobs yet.",
    );
  });

  it("explains the empty list with the next search", () => {
    expect(
      jobsLede({
        profileReady: true,
        searchReady: true,
        total: 0,
        next: "Monday 7:30 am",
      }),
    ).toContain("the next search is Monday 7:30 am");
  });
});
