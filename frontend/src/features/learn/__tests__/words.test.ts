import {
  editionDate,
  editionDay,
  explainerFor,
  explainerText,
  fullDate,
  headline,
  ledeLine,
  listenTime,
  localDate,
  nextEditionLabel,
  postDay,
  postWhen,
  refreshLine,
  sourceKindWord,
  sourcesLine,
  unreadLine,
} from "../words";
import { edition, explainer, post } from "./fixtures";

const now = new Date(2026, 11, 16, 9, 0);

describe("Learn's headline", () => {
  it("names today's edition", () => {
    expect(headline(edition())).toBe("Today's edition");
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
  const line = (parts: ReturnType<typeof ledeLine>) =>
    `${parts.text}${parts.stress ?? ""}${parts.end}`;

  it("says who it's picked for, how many posts from how many sources, and stresses what's unread", () => {
    const parts = ledeLine(
      edition({ posts: [post("a"), post("b", { read: true })] }),
      2,
    );
    expect(parts.stress).toBe("1 you haven't read yet");
    expect(line(parts)).toBe(
      "Picked for a Staff Nurse who uses AI at work. 2 posts from 2 sources, and 1 you haven't read yet.",
    );
  });

  it("counts one post and one source plainly, and notices when all are read", () => {
    const parts = ledeLine(edition({ posts: [post("a", { read: true })] }), 1);
    expect(parts.stress).toBeNull();
    expect(line(parts)).toBe(
      "Picked for a Staff Nurse who uses AI at work. 1 post from 1 source, and you've read every one.",
    );
  });

  it("gives the reason for an empty edition", () => {
    expect(line(ledeLine(edition({ state: "empty", posts: [] })))).toMatch(
      /^Tailr only keeps news with something you can learn or try/,
    );
  });

  it("works without a name, and points to Saved once the edition is done", () => {
    const plain = edition({ picked_for: "", posts: [] });
    expect(line(ledeLine(plain))).toBe(
      "Picked for you. Saved posts wait under Saved.",
    );
  });

  it("explains the wait and the setup", () => {
    expect(line(ledeLine(edition({ state: "building" })))).toMatch(
      /keep using Tailr\.$/,
    );
    expect(line(ledeLine(edition({ state: "needs_setup" })))).toMatch(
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

  it("prints the edition's day for the date block", () => {
    expect(editionDay(edition(), now)).toEqual({
      weekday: "Wednesday",
      day: "16",
      month: "December 2026",
      full: "Wednesday, 16 December",
    });
  });

  it("says in a post's margin when it came out, or when Tailr found it", () => {
    const at = new Date(2026, 11, 16, 20, 0);
    expect(
      postDay(post("a", { published_at: "2026-12-16T03:00:00" }), at),
    ).toBe("Published today");
    expect(
      postDay(post("a", { published_at: "2026-12-15T09:00:00" }), at),
    ).toBe("Published yesterday");
    expect(
      postDay(post("a", { published_at: "2026-12-12T09:00:00" }), at),
    ).toBe("Published 12 Dec");
    expect(
      postDay(
        post("a", { published_at: null, found_at: "2026-12-16T09:00:00" }),
        at,
      ),
    ).toBe("Found today");
  });

  it("dates a post by when it came out, or when Tailr found it", () => {
    const at = new Date("2026-12-16T08:00:00Z");
    expect(postWhen(post("a"), at)).toBe("2 hours ago");
    expect(postWhen(post("b", { published_at: null }), at)).toBe("1 hour ago");
  });
});

describe("the head of an explainer", () => {
  it("says who it was written for and how deep, without separators", () => {
    expect(explainerFor(explainer())).toBe(
      "A 5-min explainer for Nursing. How deep: Using AI at work.",
    );
    expect(explainerFor(explainer({ language: "ms" }))).toBe(
      "A 5-min explainer for Nursing. How deep: Using AI at work. In Bahasa Malaysia.",
    );
  });
});

describe("the foot of an explainer", () => {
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

describe("source kinds and read marks", () => {
  it("names the kinds of source it knows, and nothing for the rest", () => {
    expect(sourceKindWord("arxiv")).toBe("Research paper");
    expect(sourceKindWord("github")).toBe("GitHub");
    expect(sourceKindWord("hn")).toBe("Via Hacker News");
    expect(sourceKindWord("feed", true)).toBe("Company blog");
    expect(sourceKindWord("pigeon")).toBeNull();
  });

  it("says how much of today's edition is still unread", () => {
    expect(unreadLine(12, 10)).toBe("10 of 12 unread in today's edition.");
    expect(unreadLine(3, 0)).toBe("You've read all 3 in today's edition.");
    expect(unreadLine(1, 0)).toBe("You've read today's edition.");
  });
});

describe("listening and checking", () => {
  it("says about how long a reading lasts, at an easy pace", () => {
    expect(listenTime("one two three")).toBe("0:05");
    expect(listenTime(Array(50).fill("word").join(" "))).toBe("0:20");
    expect(listenTime(Array(300).fill("word").join(" "))).toBe("2:00");
  });

  it("reads an explainer from the gist to the words to know", () => {
    const content = {
      ...explainer().content!,
      background: ["Spreadsheet helpers read the cells you select."],
    };
    const text = explainerText(content);
    expect(text.startsWith(content.gist)).toBe(true);
    // The post in full, then how it works, then the background, as the page shows them.
    expect(text).toContain(
      `${content.details[1]} ${content.how_it_works} ${content.background[0]}`,
    );
    expect(text).toContain(content.example.after);
    expect(text.endsWith("Prompt: what you type to ask the AI")).toBe(true);
  });

  it("says what a check for new posts found", () => {
    expect(refreshLine(0)).toBe(
      "Nothing new since the last check. Tailr checks again every hour.",
    );
    expect(refreshLine(1)).toBe("1 new post, at the top.");
    expect(refreshLine(3)).toBe("3 new posts, at the top.");
  });
});
