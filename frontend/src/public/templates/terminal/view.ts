/** The editor's state every part reads: Code or Normal view, and the files on screen. */
import { createContext, useContext } from "react";

export type View = "code" | "normal";
export type IconKind = "md" | "ts" | "json" | "yml" | "sh" | "term" | "dir";

/** A file in the explorer: a pane on this page, found from its data-tm-* attributes. */
export interface OpenFile {
  id: string;
  file: string;
  human: string;
  icon: IconKind;
  lang: string;
  depth: number;
}

export interface TerminalValue {
  view: View;
  setView: (view: View) => void;
  preview: boolean;
}

export const TerminalContext = createContext<TerminalValue>({
  view: "code",
  setView: () => {},
  preview: false,
});

export function useTerminal(): TerminalValue {
  return useContext(TerminalContext);
}

/** The attributes that make a pane a file in the explorer, outline and palette. */
export function fileProps(
  file: Omit<OpenFile, "id" | "depth"> & { depth?: number },
) {
  return {
    "data-tm-file": file.file,
    "data-tm-human": file.human,
    "data-tm-icon": file.icon,
    "data-tm-lang": file.lang,
    "data-tm-depth": String(file.depth ?? 0),
  };
}

/** Reads the files on screen, in page order. */
export function readFiles(root: HTMLElement): OpenFile[] {
  return [...root.querySelectorAll<HTMLElement>("[data-tm-file]")].map(
    (el) => ({
      id: el.id,
      file: el.dataset.tmFile ?? "",
      human: el.dataset.tmHuman ?? "",
      icon: (el.dataset.tmIcon ?? "md") as IconKind,
      lang: el.dataset.tmLang ?? "",
      depth: Number(el.dataset.tmDepth ?? 0),
    }),
  );
}

function prefersLessMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Scrolls a pane into view and moves focus there, without touching the address. */
export function jump(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView({
    behavior: prefersLessMotion() ? "auto" : "smooth",
    block: "start",
  });
  const heading = target.querySelector<HTMLElement>("h1, h2, h3");
  const focusable = heading ?? target;
  if (!focusable.hasAttribute("tabindex"))
    focusable.setAttribute("tabindex", "-1");
  focusable.focus({ preventScroll: true });
}
