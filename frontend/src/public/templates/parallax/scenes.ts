/**
 * The scroll scenes, driven by one small loop instead of a smooth-scroll library.
 * It listens to whatever scrolls the page: the window on the real page, the preview's
 * own box in the editor. So the scenes play inside the preview and never take over
 * the editor's scrolling. Each `[data-plx]` element gets its progress as `--p` (0–1);
 * the CSS decides what that progress moves.
 */
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";

const LESS_MOTION = "(prefers-reduced-motion: reduce)";

function onMotionChange(notify: () => void): () => void {
  const query = matchMedia(LESS_MOTION);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

/** The visitor asked for less motion: the page shows as a still. Follows changes live. */
export function useStill(): boolean {
  return useSyncExternalStore(
    onMotionChange,
    () => matchMedia(LESS_MOTION).matches,
    () => false,
  );
}

export type SceneMode = "exit" | "cover" | "entry" | "read" | "pin";

export interface Viewport {
  /** Top of the visible area, in screen pixels. */
  top: number;
  /** Height of the visible area, in screen pixels. */
  height: number;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** How far an element has travelled through the visible area, by the scene's rule. */
export function progress(
  mode: SceneMode,
  box: { top: number; height: number },
  view: Viewport,
): number {
  const top = box.top - view.top;
  const bottom = top + box.height;
  const vh = view.height;
  const h = Math.max(box.height, 1);
  const short = Math.min(h, vh);
  switch (mode) {
    case "exit":
      return clamp(-top / h);
    case "cover":
      return clamp((vh - top) / (vh + h));
    case "entry":
      return clamp((vh - top) / short);
    case "read":
      return clamp((vh / 2 - top) / h);
    case "pin":
      return clamp(-top / Math.max(h - vh, 1));
    default:
      return bottom > 0 ? 0 : 1;
  }
}

/** Share of each step spent still, at either end, before sliding on to the next. */
const STEP_HOLD = 0.2;

/**
 * Progress in steps: across a pinned run of `steps` slides, each panel holds still for a
 * while, then eases on to the next, so a chapter is read at rest rather than mid-slide.
 */
export function stepped(value: number, steps: number): number {
  if (steps < 1) return 0;
  const at = clamp(value) * steps;
  const index = Math.min(steps - 1, Math.floor(at));
  const slide = clamp((at - index - STEP_HOLD) / (1 - 2 * STEP_HOLD));
  return (index + slide * slide * (3 - 2 * slide)) / steps;
}

/** The nearest ancestor that scrolls (the preview's box), or null for the window. */
export function findScroller(node: HTMLElement): HTMLElement | null {
  let el = node.parentElement;
  while (el && el !== document.body && el !== document.documentElement) {
    const { overflowY } = getComputedStyle(el);
    if (overflowY === "auto" || overflowY === "scroll") return el;
    el = el.parentElement;
  }
  return null;
}

function viewport(scroller: HTMLElement | null): Viewport {
  if (!scroller) return { top: 0, height: window.innerHeight };
  const rect = scroller.getBoundingClientRect();
  return { top: rect.top, height: scroller.clientHeight * scaleOf(scroller) };
}

/** Screen pixels per layout pixel: the editor shrinks its preview with a transform. */
function scaleOf(el: HTMLElement): number {
  return el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
}

function paint(root: HTMLElement, view: Viewport): void {
  root.querySelectorAll<HTMLElement>("[data-plx]").forEach((el) => {
    const rect = el.getBoundingClientRect();
    const mode = el.dataset.plx as SceneMode;
    const value = progress(mode, { top: rect.top, height: rect.height }, view);
    el.style.setProperty("--p", value.toFixed(4));
    if (mode === "pin") {
      const steps = Number(el.dataset.steps ?? 0);
      el.style.setProperty("--s", stepped(value, steps).toFixed(4));
    }
  });
  // Stacked cards: each one sinks back as the next one slides over it.
  root.querySelectorAll<HTMLElement>("[data-plx-stack]").forEach((stack) => {
    const cards = [...stack.children] as HTMLElement[];
    cards.forEach((card, index) => {
      const next = cards[index + 1];
      if (!next) return card.style.setProperty("--cp", "0");
      const rect = next.getBoundingClientRect();
      const value = progress("entry", rect, view);
      card.style.setProperty("--cp", value.toFixed(4));
    });
  });
}

/**
 * Pinning by hand. The editor shrinks its desktop preview with a transform, and the
 * browser places sticky elements inside a scaled box as if it weren't scaled; so
 * there, `[data-plx-pin]` elements are held in place here instead (CSS: `--pin`).
 */
function pin(root: HTMLElement, view: Viewport, scale: number): void {
  root.querySelectorAll<HTMLElement>("[data-plx-pin]").forEach((el) => {
    const parent = el.parentElement;
    if (!parent) return;
    const rect = el.getBoundingClientRect();
    const natural = rect.top - parseFloat(el.dataset.shift ?? "0") * scale;
    const style = getComputedStyle(el);
    const top = parseFloat(style.getPropertyValue("--pin-top")) || 0;
    const margin = parseFloat(style.marginBottom) || 0;
    const end =
      parent.getBoundingClientRect().bottom - rect.height - margin * scale;
    const target = Math.max(natural, Math.min(view.top + top * scale, end));
    const shift = ((target - natural) / scale).toFixed(2);
    el.dataset.shift = shift;
    el.style.setProperty("--pin", `${shift}px`);
  });
}

/** Marquees speed up and lean with the scroll, then settle. */
function lean(root: HTMLElement, velocity: number): void {
  const rate = 1 + Math.min(Math.abs(velocity) * 0.09, 4);
  const skew = Math.max(-8, Math.min(8, velocity * -0.35));
  root.querySelectorAll<HTMLElement>("[data-plx-band]").forEach((band) => {
    band.style.setProperty("--skew", `${skew.toFixed(2)}deg`);
    band.getAnimations?.({ subtree: true }).forEach((animation) => {
      animation.playbackRate = rate;
    });
  });
}

export interface Scenes {
  /** What scrolls the page; null for the window. */
  scroller: HTMLElement | null;
  /** Motion is off: everything shows in its resting place. */
  still: boolean;
}

export const ScenesContext = createContext<Scenes>({
  scroller: null,
  still: true,
});

export function useScenesContext(): Scenes {
  return useContext(ScenesContext);
}

/** Sets `--vh` to the visible height (in the preview, its box's), and runs the scenes. */
export function useScenes(
  root: RefObject<HTMLElement | null>,
  still: boolean,
): HTMLElement | null {
  const [scroller, setScroller] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const source = findScroller(node);
    setScroller(source);
    const target: HTMLElement | Window = source ?? window;
    let frame = 0;
    let settle = 0;
    let last = source ? source.scrollTop : window.scrollY;
    let velocity = 0;

    let scaled = false;
    const measure = () => {
      const view = viewport(source);
      const scale = scaleOf(node);
      node.style.setProperty(
        "--vh",
        `${(view.height / scale / 100).toFixed(3)}px`,
      );
      scaled = Math.abs(scale / (source ? scaleOf(source) : 1) - 1) > 0.01;
      node.toggleAttribute("data-scaled", scaled);
    };
    const update = () => {
      frame = 0;
      const view = viewport(source);
      if (scaled) pin(node, view, scaleOf(node));
      if (!still) paint(node, view);
    };
    const glide = () => {
      velocity *= 0.9;
      lean(node, velocity);
      settle = Math.abs(velocity) > 0.05 ? requestAnimationFrame(glide) : 0;
    };
    const onScroll = () => {
      const now = source ? source.scrollTop : window.scrollY;
      velocity += ((now - last) * 0.12 - velocity) * 0.5;
      last = now;
      if (!frame) frame = requestAnimationFrame(update);
      if (!still && !settle) settle = requestAnimationFrame(glide);
    };
    const onResize = () => {
      measure();
      onScroll();
    };

    measure();
    update();
    target.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    const observer = new ResizeObserver(onResize);
    observer.observe(node);
    if (source) observer.observe(source);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(settle);
      target.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      observer.disconnect();
    };
  }, [root, still]);

  return scroller;
}
