import {
  editionDate,
  fullDate,
  headline,
  ledeLine,
  listenTime,
  localDate,
  nextEditionLabel,
  postWhen,
  refreshLine,
  sourcesLine,
} from "../words";
import { edition, post } from "./fixtures";

const now = new Date(2026, 11, 16, 9, 0);

describe("Learn's headline", () => {
  it("counts today's posts, one or many", () => {
    expect(headline(edition())).toBe("2 things for you today.");
    expect(headline(edition({ posts: [post("a")] }))).toBe(
      "1 thing for you today.",
    );
  });

  it("says plainly when the edition is being made, empty or waiting on setup", () => {
    expect(headline(edition({ state: "building", posts: [] }))).toBe(
      "Putting today's edition together.",
    );
    expect(headline(edition({ state: "empty", posts: [] }))).toBe(
      "Nothing worth your time today.",
    );
    expect(headline(edition({ state: "needs_setup", posts: [] }))).toBe(
      "Tell Tailr what you do first.",
    );
  });

  it("notices when every post has been dealt with", () => {
    expect(headline(edition({ posts: [] }))).toBe(
      "You've been through today's edition.",
    );
  });
});

describe("the line under the headline", () => {
  it("says who it's picked for and when the next edition comes", () => {
    expect(ledeLine(edition(), now)).toBe(
      "Picked for a Staff Nurse who uses AI at work. Next edition tomorrow 7:00 am.",
    );
  });

  it("gives the reason for an empty edition", () => {
    expect(ledeLine(edition({ state: "empty", posts: [] }), now)).toMatch(
      /^Tailr only keeps news with something you can learn or try.*Next edition tomorrow 7:00 am\.$/,
    );
  });

  it("works without a next time or a name", () => {
    const plain = edition({ picked_for: "", next_edition_at: null });
    expect(ledeLine(plain, now)).toBe("Picked for you.");
    expect(ledeLine({ ...plain, posts: [] }, now)).toBe(
      "Saved posts wait under Saved.",
    );
  });

  it("explains the wait and the setup", () => {
    expect(ledeLine(edition({ state: "building" }), now)).toMatch(
      /keep using Tailr\.$/,
    );
    expect(ledeLine(edition({ state: "needs_setup" }), now)).toMatch(
      /Add your CV or set up your job search/,
    );
  });
});

describe("dates", () => {
  it("names the next edition's day plainly", () => {
    expect(nextEditionLabel("2026-12-16T15:00:00", now)).toBe("today 3:00 pm");
    expect(nextEditionLabel("2026-12-17T07:00:00", now)).toBe(
      "tomorrow 7:00 am",
    );
    expect(nextEditionLabel("2026-12-19T07:00:00", now)).toBe(
      "Saturday 7:00 am",
    );
    expect(nextEditionLabel(null, now)).toBeNull();
    expect(nextEditionLabel("not a date", now)).toBeNull();
  });

  it("reads an edition date as a local day", () => {
    expect(localDate("2026-12-16").getDate()).toBe(16);
    expect(editionDate(edition(), now)).toBe("Wednesday, 16 December");
    expect(editionDate(edition({ date: null }), now)).toBe(
      "Wednesday, 16 December",
    );
    expect(fullDate("2026-12-16")).toBe("16 December 2026");
  });

  it("dates a post by when it came out, or when Tailr found it", () => {
    const at = new Date("2026-12-16T08:00:00Z");
    expect(postWhen(post("a"), at)).toBe("2 hours ago");
    expect(postWhen(post("b", { published_at: null }), at)).toBe("1 hour ago");
  });
});

describe("the foot of an explainer or lab", () => {
  it("names its sources and the day it was checked, on one line", () => {
    const line = sourcesLine({
      sources: [{ name: "Docs", url: "https://x" }],
      checked_on: "2026-12-16",
    });
    expect(line).toBe(
      "Tailr wrote this from this source. Checked on 16\u00a0December\u00a02026.",
    );
    expect(
      sourcesLine({
        sources: [
          { name: "A", url: "https://a" },
          { name: "B", url: "https://b" },
        ],
        checked_on: null,
      }),
    ).toBe("Tailr wrote this from these sources.");
    expect(sourcesLine({ sources: [], checked_on: null })).toBeNull();
  });
});

describe("listening and checking", () => {
  it("says about how long a reading lasts, at an easy pace", () => {
    expect(listenTime("one two three")).toBe("0:05");
    expect(listenTime(Array(50).fill("word").join(" "))).toBe("0:20");
    expect(listenTime(Array(300).fill("word").join(" "))).toBe("2:00");
  });

  it("says what a check for new posts found", () => {
    expect(refreshLine(0)).toBe(
      "Nothing new since the last check. Tailr checks again every hour.",
    );
    expect(refreshLine(1)).toBe("1 new post, at the top.");
    expect(refreshLine(3)).toBe("3 new posts, at the top.");
  });
});
