/** Which files are open, and which one the reader is in, as they scroll. */
import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { readFiles, type OpenFile } from "./view";

export interface OutlineItem {
  id: string;
  label: string;
}

function same(a: OpenFile[], b: OpenFile[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (file, index) =>
        file.id === b[index]?.id &&
        file.file === b[index]?.file &&
        file.human === b[index]?.human,
    )
  );
}

/** The panes on screen, re-read whenever the page changes (routes and edits). */
export function useOpenFiles(main: RefObject<HTMLElement | null>): OpenFile[] {
  const [files, setFiles] = useState<OpenFile[]>([]);
  useLayoutEffect(() => {
    const node = main.current;
    if (!node) return;
    const read = () => {
      const next = readFiles(node);
      setFiles((previous) => (same(previous, next) ? previous : next));
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(node, {
      childList: true,
      subtree: true,
      attributeFilter: ["id", "data-tm-file", "data-tm-human"],
    });
    return () => observer.disconnect();
  }, [main]);
  return files;
}

/** Text a reader sees, without code tokens or screen-reader-only words. */
function plainText(el: Element): string {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll(".tm-tok, .sr-only").forEach((node) => node.remove());
  return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
}

function outlineOf(pane: HTMLElement | null): OutlineItem[] {
  if (!pane) return [];
  return [...pane.querySelectorAll<HTMLElement>("h3[id]")].map((heading) => ({
    id: heading.id,
    label: plainText(heading),
  }));
}

function scrollParent(el: HTMLElement): HTMLElement | null {
  for (
    let node = el.parentElement;
    node && node !== document.body;
    node = node.parentElement
  ) {
    const { overflowY } = getComputedStyle(node);
    if (
      /(auto|scroll)/.test(overflowY) &&
      node.scrollHeight > node.clientHeight
    )
      return node;
  }
  return null;
}

interface Viewport {
  top: number;
  height: number;
  atEnd: boolean;
}

function viewport(scroller: HTMLElement | null): Viewport {
  if (scroller) {
    return {
      top: scroller.getBoundingClientRect().top,
      height: scroller.clientHeight,
      atEnd:
        scroller.scrollTop > 0 &&
        scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4,
    };
  }
  const doc = document.documentElement;
  return {
    top: 0,
    height: window.innerHeight,
    atEnd:
      window.scrollY > 0 &&
      window.scrollY + window.innerHeight >= doc.scrollHeight - 4,
  };
}

/** The file under a reading line a third of the way down, or the last one at the end. */
function pick(files: OpenFile[], view: Viewport): string {
  const probe = view.top + Math.min(view.height * 0.32, 340);
  const bottom = view.top + view.height;
  return files.reduce((chosen, file) => {
    const box = document.getElementById(file.id)?.getBoundingClientRect();
    if (!box) return chosen;
    const reading = box.top <= probe && box.bottom > probe;
    const lastInView = view.atEnd && file.depth === 0 && box.top < bottom;
    return reading || lastInView ? file.id : chosen;
  }, files[0]?.id ?? "");
}

export function useActiveFile(
  root: RefObject<HTMLElement | null>,
  files: OpenFile[],
): { active: string; outline: OutlineItem[] } {
  const [state, setState] = useState<{
    active: string;
    outline: OutlineItem[];
  }>({
    active: "",
    outline: [],
  });
  useEffect(() => {
    const node = root.current;
    if (!node || !files.length) return;
    const scroller = scrollParent(node);
    let frame = 0;
    let last = "";
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const active = pick(files, viewport(scroller));
        if (active === last) return;
        last = active;
        setState({
          active,
          outline: outlineOf(document.getElementById(active)),
        });
      });
    };
    update();
    const target: HTMLElement | Window = scroller ?? window;
    target.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      target.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [root, files]);
  return state;
}
