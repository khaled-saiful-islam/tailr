import { render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PortfolioSite } from "../portfolio/PortfolioSite";
import { parallax } from "../templates/parallax";
import {
  aboutFacts,
  chapters,
  groupPieces,
  marks,
  mentions,
  storyPieces,
} from "../templates/parallax/about-data";
import { progress, stepped } from "../templates/parallax/scenes";
import type { PublicPage } from "../types";
import { fullPage, sparsePage } from "./fixtures";

beforeAll(() => {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
      }) as unknown as MediaQueryList,
  );
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  vi.stubGlobal("ResizeObserver", Observer);
  vi.stubGlobal("IntersectionObserver", Observer);
  window.scrollTo = () => {};
});

const summary =
  "AI engineer at Selat Pay, building search for bank staff. I build tool-calling agents and RAG in Python, and I test every change on the real model. Behind that are 9 years of engineering in PHP/Laravel and JavaScript. Outside work I build my own products; two of them, Mentora and Spendid, are live.";

const storyPage: PublicPage = {
  ...fullPage,
  hero_line: null,
  about: [],
  summary,
  skills: [
    {
      category: "technical",
      names: ["RAG", "Python", "Java", "REST", "Agile"],
    },
    { category: "tool", names: ["Laravel", "JavaScript", "Docker"] },
  ],
  projects: [
    { ...fullPage.projects[0]!, name: "Mentora", url: "https://mentora.app" },
    { ...fullPage.projects[1]!, name: "Spendid", url: null },
    { ...fullPage.projects[2]!, name: "Tailr", url: null },
  ],
};

describe("the story About tells", () => {
  it("uses the person's own About paragraphs when they wrote some", () => {
    expect(storyPieces(fullPage)).toEqual(fullPage.about);
  });

  it("leaves out the summary's first sentence when the hero already shows it", () => {
    const pieces = storyPieces(storyPage);
    expect(pieces).toHaveLength(3);
    expect(pieces[0]).toMatch(/^I build tool-calling agents/);
  });

  it("keeps the whole summary when the hero has its own line", () => {
    expect(
      storyPieces({ ...storyPage, hero_line: "I build search." }),
    ).toHaveLength(4);
  });

  it("keeps a first sentence the hero had to cut short", () => {
    const long = `${"word ".repeat(50).trim()}. Second one.`;
    expect(storyPieces({ ...storyPage, summary: long })).toHaveLength(2);
  });

  it("does not split at the full stop of an abbreviation", () => {
    const text = "First. I hold a Ph.D. in physics. Last one.";
    expect(storyPieces({ ...storyPage, summary: text })).toEqual([
      "I hold a Ph.D. in physics.",
      "Last one.",
    ]);
  });

  it("gathers more than three pieces into three chapters, in order", () => {
    expect(groupPieces(["a.", "b.", "c.", "d."])).toEqual([
      "a. b.",
      "c.",
      "d.",
    ]);
    expect(groupPieces(["a.", "b."])).toEqual(["a.", "b."]);
    expect(groupPieces([])).toEqual([]);
  });
});

describe("a chapter", () => {
  it("names each chapter from what it says", () => {
    expect(chapters(storyPage).map((chapter) => chapter.kicker)).toEqual([
      "The craft",
      "The roots",
      "Outside work",
    ]);
  });

  it("lists the skills it mentions, in the order it mentions them", () => {
    expect(
      mentions("Python then RAG, rest and agile work", [
        "RAG",
        "Python",
        "REST",
        "Agile",
      ]),
    ).toEqual(["Python", "RAG", "Agile"]);
    expect(mentions("JavaScript all day", ["Java", "JavaScript"])).toEqual([
      "JavaScript",
    ]);
  });

  it("opens the roots chapter with the years of work", () => {
    const roots = chapters(storyPage)[1]!;
    expect(roots.chips[0]!.label).toMatch(/^\d+\+ years$/);
    expect(roots.chips.map((chip) => chip.label)).toContain("Laravel");
  });

  it("marks projects with a link as live and adds the rest to outside work", () => {
    const outside = chapters(storyPage)[2]!;
    expect(outside.chips).toEqual([
      { label: "Mentora", live: true },
      { label: "Spendid", live: false },
      { label: "Tailr", live: false },
    ]);
  });

  it("fills a first chapter that mentions little with the first skills", () => {
    const quiet = { ...storyPage, summary: "Hello. I like hard problems." };
    expect(chapters(quiet)[0]!.chips.map((chip) => chip.label)).toEqual([
      "RAG",
      "Python",
      "Java",
    ]);
  });

  it("sets years and project names in italic, and nothing else when they exist", () => {
    const [, roots, outside] = chapters(storyPage);
    expect(
      roots!.marks.filter((mark) => mark.hl).map((mark) => mark.text),
    ).toEqual(["9 years"]);
    expect(
      outside!.marks.filter((mark) => mark.hl).map((mark) => mark.text),
    ).toEqual(["Mentora", "Spendid"]);
  });

  it("sizes long chapters smaller so they fit the screen", () => {
    const long = { ...storyPage, about: [`${"word ".repeat(70).trim()}.`] };
    expect(chapters(long)[0]!.size).toBe("s");
    expect(chapters(storyPage)[0]!.size).toBe("l");
  });

  it("splits text around the marked words, keeping every character", () => {
    const parts = marks("Built Mentora in 2 years.", ["Mentora", "2 years"]);
    expect(parts).toEqual([
      { text: "Built ", hl: false },
      { text: "Mentora", hl: true },
      { text: " in ", hl: false },
      { text: "2 years", hl: true },
      { text: ".", hl: false },
    ]);
  });
});

describe("the quick facts", () => {
  it("leads with what they are doing now and ends with life away from work", () => {
    const facts = aboutFacts(fullPage);
    expect(facts[0]).toEqual({ label: "Now", value: fullPage.currently });
    expect(facts.at(-1)).toEqual({
      label: "Away from work",
      value: "Badminton, Street food",
    });
  });
});

describe("the pinned run", () => {
  const view = { top: 0, height: 800 };

  it("measures progress across the length it stays pinned", () => {
    expect(progress("pin", { top: 0, height: 1800 }, view)).toBe(0);
    expect(progress("pin", { top: -500, height: 1800 }, view)).toBe(0.5);
    expect(progress("pin", { top: -1200, height: 1800 }, view)).toBe(1);
  });

  it("holds each chapter still before sliding to the next", () => {
    expect(stepped(0, 3)).toBe(0);
    expect(stepped(0.05, 3)).toBe(0);
    expect(stepped(1 / 3, 3)).toBeCloseTo(1 / 3);
    expect(stepped(0.5, 3)).toBeCloseTo(0.5);
    expect(stepped(1, 3)).toBe(1);
    expect(stepped(0.7, 0)).toBe(0);
  });
});

function show(page: PublicPage) {
  return render(
    <PortfolioSite
      kit={parallax}
      page={{ ...page, template: "parallax" }}
      mode="light"
      onToggleMode={() => {}}
      preview
    />,
  );
}

describe("the About section", () => {
  it("shows a chapter for each part of the story, then the quick facts", () => {
    show(storyPage);
    const about = screen.getByRole("region", { name: "About" });
    const panels = within(about).getAllByRole("article");
    expect(panels.map((panel) => panel.getAttribute("aria-label"))).toEqual([
      "The craft",
      "The roots",
      "Outside work",
      "Quick facts",
    ]);
    expect(
      within(panels[0]!).getByText(/I build tool-calling agents and RAG/),
    ).toBeInTheDocument();
    expect(within(panels[3]!).getByText("Based in")).toBeInTheDocument();
  });

  it("never repeats the hero's sentence", () => {
    show(storyPage);
    const about = screen.getByRole("region", { name: "About" });
    expect(about.textContent).not.toContain("building search for bank staff");
  });

  it("shows nothing when there is no story and no facts", () => {
    show({
      ...sparsePage,
      summary: null,
      about: [],
      location: null,
      languages: [],
      education: [],
      experiences: [],
      interests: [],
      currently: null,
    });
    expect(
      screen.queryByRole("region", { name: "About" }),
    ).not.toBeInTheDocument();
  });
});
