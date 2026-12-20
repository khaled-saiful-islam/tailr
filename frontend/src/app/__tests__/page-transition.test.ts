import type { createBrowserRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pageMove, withPageTransitions } from "../page-transition";

type Router = ReturnType<typeof createBrowserRouter>;
type Subscriber = Parameters<Router["subscribe"]>[0];

describe("which way a page change travels", () => {
  it("slides ahead and back along the menu", () => {
    expect(pageMove("/", "/jobs")).toBe("ahead");
    expect(pageMove("/daily-read", "/applications")).toBe("back");
    expect(pageMove("/profile", "/")).toBe("back");
  });

  it("goes deeper into a page and comes back up", () => {
    expect(pageMove("/jobs", "/jobs/123")).toBe("deeper");
    expect(pageMove("/applications/rimbun", "/applications")).toBe("up");
  });

  it("counts a place filed under an area as that area", () => {
    // A prepared application is part of Jobs on the menu.
    expect(pageMove("/", "/apply/123")).toBe("ahead");
  });

  it("doesn't move when only the query changes", () => {
    expect(pageMove("/jobs", "/jobs")).toBeNull();
  });
});

function fakeRouter() {
  const subscribers: Subscriber[] = [];
  const router = {
    navigate: vi.fn(() => Promise.resolve()),
    subscribe: vi.fn((fn: Subscriber) => {
      subscribers.push(fn);
      return () => undefined;
    }),
  };
  return { router: router as unknown as Router, raw: router, subscribers };
}

function reducedMotion(reduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query.includes("reduce"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe("page transitions on the router", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
    Object.assign(document, { startViewTransition: vi.fn() });
    reducedMotion(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, "startViewTransition");
    delete document.documentElement.dataset.pageMove;
  });

  it("animates a move to another page", async () => {
    const { router, raw } = fakeRouter();
    await withPageTransitions(router).navigate("/jobs", { replace: true });
    expect(raw.navigate).toHaveBeenCalledWith("/jobs", {
      replace: true,
      viewTransition: true,
    });
  });

  it("leaves query changes, history steps and reduced motion alone", async () => {
    const { router, raw } = fakeRouter();
    const wrapped = withPageTransitions(router);
    await wrapped.navigate({ search: "?sort=new" });
    await wrapped.navigate("?page=2");
    await wrapped.navigate(-1);
    reducedMotion(true);
    await wrapped.navigate("/daily-read");
    for (const call of raw.navigate.mock.calls as unknown[][]) {
      expect(call[1]).not.toMatchObject({ viewTransition: true });
    }
  });

  it("leaves the router as it is where the browser can't animate", () => {
    Reflect.deleteProperty(document, "startViewTransition");
    const { router, raw } = fakeRouter();
    expect(withPageTransitions(router)).toBe(router);
    expect(raw.subscribe).not.toHaveBeenCalled();
  });

  it("marks the way the page travels while it animates", () => {
    const { router, subscribers } = fakeRouter();
    withPageTransitions(router);
    const opts = {
      deletedFetchers: [],
      newErrors: null,
      flushSync: false,
      viewTransitionOpts: {
        currentLocation: { pathname: "/daily-read" },
        nextLocation: { pathname: "/jobs" },
      },
    };
    subscribers[0]!({} as never, opts as never);
    expect(document.documentElement.dataset.pageMove).toBe("back");
  });
});
