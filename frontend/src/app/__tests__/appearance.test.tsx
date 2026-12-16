import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyToDocument,
  isThemeChoice,
  readStored,
  resolveTheme,
  revealRadius,
  THEME_KEY,
} from "../appearance";
import { ThemeProvider } from "../theme";
import { useTheme } from "../theme-context";

function mockMedia(matches: { dark?: boolean; reduced?: boolean } = {}) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("reduce")
        ? Boolean(matches.reduced)
        : Boolean(matches.dark),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.palette;
  mockMedia();
});

afterEach(() => vi.unstubAllGlobals());

describe("appearance rules", () => {
  it("knows the three theme choices", () => {
    expect(isThemeChoice("system")).toBe(true);
    expect(isThemeChoice("sepia")).toBe(false);
  });

  it("follows the device only when asked to", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
  });

  it("ignores stored nonsense and falls back", () => {
    localStorage.setItem(THEME_KEY, "sepia");
    expect(readStored(THEME_KEY, isThemeChoice, "system")).toBe("system");
    localStorage.setItem(THEME_KEY, "dark");
    expect(readStored(THEME_KEY, isThemeChoice, "system")).toBe("dark");
  });

  it("grows the reveal far enough to cover the window from any corner", () => {
    expect(revealRadius({ x: 0, y: 0 }, 300, 400)).toBe(500);
    expect(revealRadius({ x: 150, y: 200 }, 300, 400)).toBe(250);
  });

  it("puts the theme on the page and drops any old palette", () => {
    document.documentElement.dataset.palette = "orchid";
    applyToDocument("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.dataset.palette).toBeUndefined();
  });
});

function Probe() {
  const { choice, resolved, setChoice } = useTheme();
  return (
    <div>
      <p>
        {choice} {resolved}
      </p>
      <button onClick={() => setChoice("dark", { x: 10, y: 10 })}>dark</button>
    </div>
  );
}

describe("the theme provider", () => {
  it("starts from what this browser saved", () => {
    localStorage.setItem(THEME_KEY, "dark");
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByText("dark dark")).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("changes the theme and remembers it", () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByText("system light")).toBeInTheDocument();

    // No view transitions here: the colours ease across, then the class goes.
    vi.useFakeTimers();
    act(() => screen.getByText("dark").click());
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.classList.contains("theme-fading")).toBe(
      true,
    );
    act(() => vi.runAllTimers());
    expect(document.documentElement.classList.contains("theme-fading")).toBe(
      false,
    );
    vi.useRealTimers();
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  });
});
