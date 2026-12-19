import type {
  createBrowserRouter,
  RouterNavigateOptions,
  To,
} from "react-router";
import { isNavActive, navItems } from "./nav";

type Router = ReturnType<typeof createBrowserRouter>;

/**
 * Which way a page change travels: along the menu (ahead or back), or into a page and
 * back up out of it. The stylesheet slides the new page in from that side.
 */
export type PageMove = "ahead" | "back" | "deeper" | "up";

function area(pathname: string): number {
  return navItems.findIndex((item) => isNavActive(item, pathname));
}

function depth(pathname: string): number {
  return pathname.split("/").filter(Boolean).length;
}

export function pageMove(from: string, to: string): PageMove | null {
  if (from === to) return null;
  const start = area(from);
  const end = area(to);
  if (start !== -1 && end !== -1 && start !== end) {
    return end > start ? "ahead" : "back";
  }
  return depth(to) >= depth(from) ? "deeper" : "up";
}

/** The page a navigation lands on; a query or hash alone stays on this one. */
function landingPath(to: To | null): string | null {
  if (to == null) return null;
  const path = typeof to === "string" ? to : to.pathname;
  if (!path) return window.location.pathname;
  return new URL(path, window.location.href).pathname;
}

function canAnimate(): boolean {
  return (
    "startViewTransition" in document &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Every move to another page plays as a view transition, so no link has to ask for one.
 * Changing only the query (filters, sorting, tabs kept in the address) stays instant, as
 * does everything when motion is reduced. Back and forward replay the transition that
 * brought you, so they animate too.
 */
export function withPageTransitions(router: Router): Router {
  if (!("startViewTransition" in document)) return router;
  router.subscribe((_state, { viewTransitionOpts }) => {
    if (!viewTransitionOpts) return;
    const move = pageMove(
      viewTransitionOpts.currentLocation.pathname,
      viewTransitionOpts.nextLocation.pathname,
    );
    if (move) document.documentElement.dataset.pageMove = move;
    else delete document.documentElement.dataset.pageMove;
  });
  function navigate(
    to: To | number | null,
    opts?: RouterNavigateOptions,
  ): Promise<void> {
    if (typeof to === "number") return router.navigate(to);
    const path = landingPath(to);
    const animate =
      path !== null && path !== window.location.pathname && canAnimate();
    return router.navigate(
      to,
      animate
        ? { ...opts, viewTransition: opts?.viewTransition ?? true }
        : opts,
    );
  }
  return new Proxy(router, {
    get: (target, key, receiver) =>
      key === "navigate" ? navigate : Reflect.get(target, key, receiver),
  });
}
