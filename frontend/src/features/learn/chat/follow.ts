import { useCallback, useEffect, useRef, useState } from "react";

/** How close to the bottom still counts as "at the bottom". */
const NEAR = 48;

const pageEnd = () => document.documentElement.scrollHeight;
const atBottom = () => window.innerHeight + window.scrollY >= pageEnd() - NEAR;
const toBottom = (behavior: ScrollBehavior) =>
  window.scrollTo({ top: pageEnd(), behavior });

/**
 * Keep the end of the chat in view: it opens at the bottom, a new question scrolls there,
 * and while the chat grows (an answer being written, then its follow-ups) the page follows
 * it. Scrolling up to read stops the following; scrolling back down, or asking, resumes it.
 * Returns a ref for the element that grows.
 */
export function useFollowBottom(count: number) {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const following = useRef(true);
  const seen = useRef(0);

  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (atBottom()) following.current = true;
      else if (y < lastY) following.current = false; // the person scrolled up
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (count > 0 && count !== seen.current) {
      const calm = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      following.current = true;
      toBottom(seen.current === 0 || calm ? "auto" : "smooth");
    }
    seen.current = count;
  }, [count]);

  useEffect(() => {
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (following.current) toBottom("auto");
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);

  return useCallback((element: HTMLElement | null) => setNode(element), []);
}
