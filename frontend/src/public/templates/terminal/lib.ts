/** Small helpers the editor parts share. */
import type { CSSProperties } from "react";
import type { PageProject, PublicPage } from "../../types";

export const btn = "tm-btn";
export const primary = "tm-btn tm-btn-primary";
export const ghost = "tm-btn tm-btn-ghost";

/** Indent depth for a code line: drives the padding and the indent guides. */
export function depth(level: number): CSSProperties {
  return { "--d": level } as CSSProperties;
}

/** The person's handle at the prompt: their first name, lower case. */
export function handle(page: PublicPage): string {
  const first = (page.name.split(/\s+/)[0] ?? "")
    .normalize("NFD")
    .replace(/[^a-zA-Z0-9-]/g, "")
    .toLowerCase();
  return first || page.slug;
}

/** Where they are, as a host name: "Kuala Lumpur, Malaysia" becomes "kl". */
export function hostName(page: PublicPage): string | null {
  const city = page.location?.split(",")[0]?.trim();
  if (!city) return null;
  const words = city
    .normalize("NFD")
    .replace(/[^a-zA-Z\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return null;
  return words.length > 1
    ? words
        .map((word) => word[0])
        .join("")
        .toLowerCase()
    : (words[0] ?? "").toLowerCase().slice(0, 10);
}

/** A project as a file in projects/. */
export function projectFile(project: PageProject): string {
  return `${project.path}.md`;
}
