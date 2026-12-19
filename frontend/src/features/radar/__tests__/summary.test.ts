import type { CompleteSettings, RadarOptions } from "../api";
import { listWords, searchSummary } from "../summary";

const settings = (overrides: Partial<CompleteSettings> = {}) =>
  ({
    roles: ["AI Engineer", "Data Scientist"],
    anywhere: true,
    places: [],
    work_modes: ["onsite", "hybrid", "remote"],
    salary_min: 9000,
    ...overrides,
  }) as CompleteSettings;

const options = {
  places: [
    { key: "kl", label: "Kuala Lumpur" },
    { key: "sel", label: "Selangor" },
  ],
} as unknown as RadarOptions;

describe("listing words", () => {
  it("joins with commas and a last word", () => {
    expect(listWords([])).toBe("");
    expect(listWords(["A"])).toBe("A");
    expect(listWords(["A", "B", "C"])).toBe("A, B and C");
    expect(listWords(["A", "B"], "or")).toBe("A or B");
  });
});

describe("the search in one sentence", () => {
  it("says the titles, where and the lowest pay", () => {
    expect(searchSummary(settings())).toEqual({
      roles: "AI Engineer and Data Scientist",
      where: "anywhere in Malaysia",
      pay: "paying RM 9,000 a month or more",
    });
  });

  it("names chosen places and narrowed ways of working", () => {
    const summary = searchSummary(
      settings({
        anywhere: false,
        places: ["kl", "sel"],
        work_modes: ["remote", "hybrid"],
        salary_min: null,
      }),
      options,
    );
    expect(summary.where).toBe(
      "in Kuala Lumpur and Selangor, remote or hybrid",
    );
    expect(summary.pay).toBe("at any pay");
  });

  it("has no titles to name when there are none", () => {
    expect(searchSummary(settings({ roles: [] })).roles).toBeNull();
  });
});
