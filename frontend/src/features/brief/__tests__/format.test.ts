import type { Match } from "../api";
import {
  foundLabel,
  jobLine,
  payLabel,
  placeLabel,
  sentence,
  sourceLabel,
  splitAtBar,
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
