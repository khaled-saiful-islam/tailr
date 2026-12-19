import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PortfolioSite } from "../portfolio/PortfolioSite";
import { terminal } from "../templates/terminal";
import { handle, hostName } from "../templates/terminal/lib";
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
  Element.prototype.scrollIntoView = () => {};
});

function show(page: PublicPage, preview = true) {
  return render(
    <PortfolioSite
      kit={terminal}
      page={{ ...page, template: "terminal" }}
      mode="dark"
      onToggleMode={() => {}}
      preview={preview}
    />,
  );
}

function root(container: HTMLElement): HTMLElement {
  const el = container.querySelector<HTMLElement>(".tm");
  if (!el) throw new Error("no terminal root");
  return el;
}

function openPalette() {
  const [search] = screen.getAllByRole("button", { name: /Search or jump/ });
  if (!search) throw new Error("no search button");
  fireEvent.click(search);
}

describe("the prompt", () => {
  it("uses the first name as the user and the city as the host", () => {
    expect(handle(fullPage)).toBe("nur");
    expect(hostName(fullPage)).toBe("kl");
    expect(hostName({ ...fullPage, location: "Penang, Malaysia" })).toBe(
      "penang",
    );
    expect(hostName({ ...fullPage, location: null })).toBeNull();
  });
});

describe("the Terminal design", () => {
  it("introduces the person with real landmarks", () => {
    show(fullPage);
    expect(
      screen.getByRole("heading", { level: 1, name: fullPage.name }),
    ).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Sections" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
  });

  it("opens every file on a one-page portfolio in the explorer", () => {
    show(fullPage);
    const nav = screen.getByRole("navigation", { name: "Sections" });
    for (const file of [
      "README.md",
      "about.md",
      "expertise.md",
      "achievements.yml",
      "experience.ts",
      "education.yml",
      "skills.json",
      "reviews.md",
      "contact.sh",
    ]) {
      expect(within(nav).getByText(file)).toBeInTheDocument();
    }
  });

  it("prints quick facts from the profile, and leaves out what's missing", () => {
    const { container, unmount } = show(fullPage);
    const facts = container.querySelector('dl[aria-label="Quick facts"]');
    const keys = [...(facts?.querySelectorAll("dt") ?? [])].map(
      (dt) => dt.textContent,
    );
    expect(keys).toEqual(["uptime", "focus", "stack", "edu", "cert", "speaks"]);
    expect(facts?.textContent).toContain("Retrieval and RAG, Evaluation");
    unmount();

    const { container: plain } = show({
      ...fullPage,
      expertise: [],
      certifications: [],
    });
    const fewer = plain.querySelector('dl[aria-label="Quick facts"]');
    const left = [...(fewer?.querySelectorAll("dt") ?? [])].map(
      (dt) => dt.textContent,
    );
    expect(left).toEqual(["uptime", "stack", "edu", "speaks"]);
  });

  it("switches to the Normal view and back", () => {
    const { container } = show(fullPage);
    expect(root(container).dataset.view).toBe("code");
    fireEvent.click(screen.getByRole("button", { name: "Normal view" }));
    expect(root(container).dataset.view).toBe("normal");
    expect(screen.getByRole("button", { name: "Normal view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Code view" }));
    expect(root(container).dataset.view).toBe("code");
  });

  it("jumps anywhere from the command palette", () => {
    const { container } = show(fullPage);
    openPalette();
    const input = screen.getByRole("combobox");
    expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: "experience" } });
    const options = screen.getAllByRole("option");
    expect(options[0]).toHaveTextContent("experience.ts");
    fireEvent.change(input, { target: { value: "normal" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(root(container).dataset.view).toBe("normal");
  });

  it("closes the palette with Escape", () => {
    show(fullPage);
    openPalette();
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("leaves Command K to the editor in the owner's preview", () => {
    show(fullPage, true);
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens the palette with Command K on the published page", () => {
    show(fullPage, false);
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(screen.getByRole("dialog", { name: "Jump to" })).toBeInTheDocument();
  });

  it("holds up with almost nothing to show", () => {
    const { container } = show(sparsePage);
    expect(
      screen.getByRole("heading", { level: 1, name: sparsePage.name }),
    ).toBeInTheDocument();
    expect(container.querySelector(".tm-stats")).toBeNull();
    expect(container.querySelector(".tm-fetch")).toBeNull();
    expect(container.querySelector("#tm-work")).toBeNull();
    expect(container.querySelector("#tm-contact")).toBeNull();
  });

  it("holds up with a long career", () => {
    const { container } = show(busyPage);
    expect(container.querySelectorAll(".tm-role")).toHaveLength(8);
    expect(container.querySelectorAll("#tm-work article")).toHaveLength(10);
    expect(container.querySelector(".tm-tree-out")?.textContent).toContain(
      "4 more",
    );
  });

  it("lists the pages of a multi-page portfolio and opens a project", () => {
    show({ ...fullPage, layout: "multi_page" });
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(within(nav).getByText("about.md").closest("a")).toHaveAttribute(
      "href",
      "/p/aina/about",
    );
    fireEvent.click(within(nav).getByText("project-0.md"));
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: fullPage.projects[0]?.name,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Problem and approach" }),
    ).toBeInTheDocument();
  });
});
