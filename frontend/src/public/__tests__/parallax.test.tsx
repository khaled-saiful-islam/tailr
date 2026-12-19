import { render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PortfolioSite } from "../portfolio/PortfolioSite";
import { parallax } from "../templates/parallax";
import { greetings, introWords } from "../templates/parallax/greeting";
import {
  coverWords,
  hasContent,
  heroLine,
  ringText,
  roleLine,
  STACKED,
  yearOf,
} from "../templates/parallax/lib";
import { progress } from "../templates/parallax/scenes";
import type { PublicPage } from "../types";
import { busyPage, fullPage, sparsePage } from "./fixtures";

let reduce = false;

beforeAll(() => {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: reduce && query.includes("reduce"),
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

function show(page: PublicPage, preview = true) {
  return render(
    <PortfolioSite
      kit={parallax}
      page={{ ...page, template: "parallax" }}
      mode="light"
      onToggleMode={() => {}}
      preview={preview}
    />,
  );
}

describe("the greeting", () => {
  it("says hello only in the languages the person lists, in their order", () => {
    expect(
      greetings([
        { name: "Bahasa Malaysia", proficiency: "native" },
        { name: "English", proficiency: "fluent" },
        { name: "Mandarin", proficiency: "basic" },
      ]),
    ).toEqual(["Hai", "Hello", "你好"]);
  });

  it("tells Indonesian from Malay and leaves unknown languages out", () => {
    expect(
      greetings([
        { name: "Bahasa Indonesia", proficiency: "fluent" },
        { name: "Klingon", proficiency: "basic" },
      ]),
    ).toEqual(["Halo"]);
  });

  it("is skipped with fewer than two greetings or hidden languages", () => {
    expect(introWords(fullPage)).toEqual(["Hello", "Hai"]);
    expect(
      introWords({
        ...fullPage,
        languages: [{ name: "English", proficiency: "native" }],
      }),
    ).toEqual([]);
    expect(introWords({ ...fullPage, hidden_sections: ["languages"] })).toEqual(
      [],
    );
    expect(introWords(sparsePage)).toEqual([]);
  });

  it("never plays inside the owner's preview", () => {
    show(fullPage);
    expect(document.querySelector(".plx-intro")).toBeNull();
  });
});

describe("the hero", () => {
  it("joins the status and the note on the badge when they fit", () => {
    expect(ringText({ ...fullPage, availability_note: "AI roles in KL" })).toBe(
      "Open to new roles · AI roles in KL",
    );
    expect(
      ringText({
        ...fullPage,
        availability_note:
          "Senior AI roles in Kuala Lumpur, Singapore or remote",
      }),
    ).toBe("Open to new roles");
    expect(ringText(sparsePage)).toBeNull();
  });

  it("names the company once", () => {
    expect(roleLine(fullPage)).toBe("Senior AI Engineer — Company 1");
    expect(
      roleLine({ ...fullPage, headline: "Senior AI Engineer at Company 1" }),
    ).toBe("Senior AI Engineer at Company 1");
    expect(roleLine({ ...sparsePage, headline: null })).toBeNull();
  });

  it("opens with the hero line, or only the summary's first sentence", () => {
    expect(
      heroLine({ ...fullPage, hero_line: "  I build AI people use.  " }),
    ).toBe("I build AI people use.");
    const summary =
      "AI engineer at Selat Pay, building search for bank staff. Before that, six years of e-commerce. Outside work I run two products.";
    expect(heroLine({ ...fullPage, hero_line: null, summary })).toBe(
      "AI engineer at Selat Pay, building search for bank staff.",
    );
    expect(
      heroLine({ ...fullPage, hero_line: null, summary: "No full stop here" }),
    ).toBe("No full stop here");
    expect(heroLine({ ...fullPage, hero_line: "", summary: null })).toBeNull();
  });

  it("cuts a first sentence too long for the hero at a word", () => {
    const long = `${"word ".repeat(60).trim()}.`;
    const line = heroLine({ ...fullPage, hero_line: null, summary: long })!;
    expect(line.length).toBeLessThanOrEqual(161);
    expect(line.endsWith("…")).toBe(true);
    expect(line).not.toMatch(/\s…$/);
  });

  it("never puts the whole summary in the hero", () => {
    const summary =
      "First sentence about the work. Second sentence that belongs in About. Third one too.";
    show({ ...fullPage, hero_line: null, summary });
    const intro = document.querySelector(".plx-hero-intro")!;
    expect(intro.textContent).toContain("First sentence about the");
    expect(intro.textContent).not.toContain("Second sentence");
  });

  it("sets the name once, word by word, never as a running line", () => {
    show({ ...fullPage, name: "Muhammad Hafiz Rahman" });
    const name = document.querySelector(".plx-hero-name")!;
    expect(name.textContent?.replace(/\s+/g, " ").trim()).toBe(
      "Muhammad Hafiz Rahman",
    );
    expect(name.querySelectorAll(".plx-name-word")).toHaveLength(3);
    // Phones size the name so its longest word fits the width.
    const hero = document.querySelector<HTMLElement>(".plx-hero")!;
    expect(hero.style.getPropertyValue("--word")).toBe("8");
  });

  it("shows the photo, or the initials when there is none", () => {
    const { unmount } = show({ ...fullPage, photo_url: "/photo.jpg" });
    expect(document.querySelector(".plx-arch img")?.getAttribute("src")).toBe(
      "/photo.jpg",
    );
    unmount();
    show(fullPage);
    expect(screen.getAllByRole("img", { name: fullPage.name })[0]).toHaveClass(
      "plx-mono",
    );
    expect(document.querySelector(".plx-arch")?.textContent).toBe("NA");
  });

  it("shows the photo itself once in the arch and once in the contact circle", () => {
    show({ ...fullPage, photo_url: "/photo.jpg" });
    const arch = document.querySelector<HTMLElement>(".plx-arch")!;
    expect(arch.querySelectorAll("img")).toHaveLength(1);
    expect(within(arch).getByRole("img", { name: fullPage.name })).toHaveClass(
      "plx-photo",
    );
    expect(document.querySelectorAll(".plx-me img")).toHaveLength(1);
  });
});

describe("the work", () => {
  it("pins the first projects as cards and lists the rest", () => {
    show(busyPage);
    expect(document.querySelectorAll(".plx-card")).toHaveLength(STACKED);
    const index = document.querySelector(".plx-index") as HTMLElement;
    expect(within(index).getAllByRole("link")).toHaveLength(
      busyPage.projects.length - STACKED,
    );
  });

  it("frames the project's own image, or sets a card from its own words", () => {
    show({
      ...fullPage,
      projects: [
        { ...fullPage.projects[0]!, image_url: "/shot.png" },
        ...fullPage.projects.slice(1),
      ],
    });
    expect(document.querySelector(".plx-shot img")?.getAttribute("src")).toBe(
      "/shot.png",
    );
    expect(document.querySelectorAll(".plx-shot-type")).toHaveLength(2);
  });

  it("uses words the card doesn't already show", () => {
    const project = fullPage.projects[1]!;
    expect(coverWords(project)).toBe(project.bullets[0]);
    expect(coverWords({ ...project, bullets: [], summary: null })).toBe(
      project.name,
    );
  });
});

describe("a sparse page", () => {
  it("shows the person and leaves out empty parts and their links", () => {
    show(sparsePage);
    expect(screen.getAllByText(sparsePage.name).length).toBeGreaterThan(0);
    expect(document.querySelector(".plx-work")).toBeNull();
    expect(document.querySelector(".plx-xp")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Sections" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Work" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Open menu" })).toBeNull();
  });

  it("only links to parts that have something in them", () => {
    expect(hasContent(sparsePage, { page: "home", section: "work" })).toBe(
      false,
    );
    expect(hasContent(fullPage, { page: "home", section: "work" })).toBe(true);
    expect(
      hasContent({ ...sparsePage, about: ["Hi."] }, { page: "about" }),
    ).toBe(true);
  });
});

describe("motion", () => {
  it("measures how far a scene has moved through the view", () => {
    const view = { top: 0, height: 800 };
    expect(progress("exit", { top: -400, height: 800 }, view)).toBe(0.5);
    expect(progress("entry", { top: 800, height: 400 }, view)).toBe(0);
    expect(progress("entry", { top: 400, height: 400 }, view)).toBe(1);
    expect(progress("cover", { top: 0, height: 800 }, view)).toBe(0.5);
    expect(progress("read", { top: 400, height: 1000 }, view)).toBe(0);
  });

  it("rests everything in place when the visitor asks for less motion", () => {
    reduce = true;
    show(fullPage);
    expect(document.querySelector(".plx")).toHaveClass("is-still");
    reduce = false;
  });

  it("finds the year in a period", () => {
    expect(yearOf("Mar 2021 – Present")).toBe("2021");
    expect(yearOf("Present")).toBeNull();
  });
});
