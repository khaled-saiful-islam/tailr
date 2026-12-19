import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PortfolioSite } from "../portfolio/PortfolioSite";
import { bento } from "../templates/bento";
import {
  figuresIn,
  fitRow,
  heroFigures,
  moreHighlights,
  pack,
  tenure,
} from "../templates/bento/layout";
import { localTime, partOfDay, place } from "../templates/bento/place";
import type { PublicPage } from "../types";
import { busyPage, fullPage, sparsePage } from "./fixtures";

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

function show(page: PublicPage) {
  return render(
    <PortfolioSite
      kit={bento}
      page={{ ...page, template: "bento" }}
      mode="light"
      onToggleMode={() => {}}
      preview
    />,
  );
}

describe("where the person is", () => {
  it("finds the city, the rest of the place and its time zone", () => {
    expect(place("Kuala Lumpur, Malaysia")).toEqual({
      city: "Kuala Lumpur",
      region: "Malaysia",
      zone: "Asia/Kuala_Lumpur",
    });
    expect(place("Shoreditch, London")?.zone).toBe("Europe/London");
    expect(place("São Paulo")?.zone).toBe("America/Sao_Paulo");
  });

  it("keeps an unknown place's name and leaves the clock out", () => {
    expect(place("Remote")).toEqual({
      city: "Remote",
      region: null,
      zone: null,
    });
    expect(place("Kyiv, Ukraine")?.zone).toBeNull();
    expect(place(null)).toBeNull();
    expect(place("  ")).toBeNull();
  });

  it("tells the local time and the part of the day", () => {
    const time = localTime(
      "Asia/Kuala_Lumpur",
      new Date("2026-12-19T09:30:05Z"),
    );
    expect(time).toMatchObject({
      hours: "17",
      minutes: "30",
      seconds: "05",
      hour: 17.5,
    });
    expect(time?.offset).toBe("GMT+8");
    expect(localTime("Not/AZone", new Date())).toBeNull();
    expect([7, 13, 19, 23].map(partOfDay)).toEqual([
      "Morning",
      "Afternoon",
      "Evening",
      "Night",
    ]);
  });
});

describe("the tile layout", () => {
  it("lets the intro take the room a missing tile leaves", () => {
    expect(
      fitRow([
        { key: "intro", span: 2, grow: 2 },
        { key: "face", span: 1, grow: 1 },
      ]),
    ).toEqual([
      { key: "intro", lg: 3, md: 2 },
      { key: "face", lg: 1, md: 2 },
    ]);
  });

  it("never leaves a hole in a row", () => {
    const placed = pack([
      { key: "a", span: 1 },
      { key: "b", span: 1 },
      { key: "c", span: 2, grow: 3 },
      { key: "d", span: 1, grow: 2 },
    ]);
    expect(placed.map((cell) => cell.lg)).toEqual([1, 1, 2, 4]);
    expect(placed.map((cell) => cell.md)).toEqual([1, 1, 2, 2]);
  });
});

describe("the numbers", () => {
  it("leads with years of work, then the person's highlights, three at most", () => {
    const figures = heroFigures(fullPage);
    expect(figures).toHaveLength(3);
    expect(figures[0]?.value).toMatch(/^\d+ yrs?$/);
    expect(figures.slice(1).map((item) => item.value)).toEqual([
      "40,000",
      "38%",
    ]);
    expect(heroFigures(sparsePage)).toEqual([]);
  });

  it("shows the highlights the hero had no room for with the achievements", () => {
    const page = {
      ...fullPage,
      highlights: [
        ...fullPage.highlights,
        { value: "12%", label: "more add-to-cart", fact_id: null },
      ],
    };
    expect(moreHighlights(page).map((item) => item.value)).toEqual(["12%"]);
    expect(
      moreHighlights({ ...page, hidden_sections: ["highlights"] }),
    ).toEqual([]);
  });

  it("bolds figures in prose but not years", () => {
    const parts = figuresIn("In 2024 it cut cost by 38% for 40,000 staff.");
    expect(
      parts.filter((part) => part.figure).map((part) => part.text),
    ).toEqual(["38%", "40,000"]);
  });

  it("says how long someone has been in a role", () => {
    expect(tenure("2023-03", new Date(2026, 11, 19))).toBe("3 yr 9 mo");
    expect(tenure(null, new Date())).toBeNull();
  });
});

describe("the Bento design", () => {
  it("shows the whole story for a full profile", () => {
    const { container } = show(fullPage);
    expect(
      screen.getByRole("heading", { level: 1, name: fullPage.name }),
    ).toBeInTheDocument();
    expect(container.querySelector(".bn-city")).toHaveTextContent(
      "Kuala Lumpur",
    );
    expect(
      screen.getByText("Building search for 40,000 staff"),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(fullPage.projects[1]!.name).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Innovation Award")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /send message/i }),
    ).toBeInTheDocument();
  });

  it("holds up with almost nothing to show", () => {
    const { container } = show(sparsePage);
    expect(screen.getAllByText("Hafiz").length).toBeGreaterThan(0);
    expect(container.querySelector(".bn-monogram")).not.toBeNull();
    expect(
      container.querySelector(".bn-stats, .bn-where, .bn-years, .bn-lead"),
    ).toBeNull();
    expect(screen.queryByText("Get in touch")).toBeNull();
  });

  it("holds up with a long career", () => {
    const { container } = show(busyPage);
    expect(container.querySelectorAll(".bn-card")).toHaveLength(9);
    expect(container.querySelectorAll(".bn-lane")).toHaveLength(4);
    expect(container.querySelectorAll(".bn-xp-row")).toHaveLength(8);
  });

  it("opens a project as its own page", () => {
    show(fullPage);
    const project = fullPage.projects[0]!;
    fireEvent.click(screen.getAllByRole("link", { name: project.name })[0]!);
    expect(
      screen.getByRole("heading", { level: 1, name: project.name }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Staff searched documents for hours."),
    ).toBeInTheDocument();
    expect(screen.getByText(fullPage.projects[1]!.name)).toBeInTheDocument();
  });
});
