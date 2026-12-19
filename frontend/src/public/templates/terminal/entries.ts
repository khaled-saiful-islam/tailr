/** What the explorer and the palette list: pages to open, or files on this page. */
import { visible } from "../../portfolio/data";
import type { Route } from "../../portfolio/routing";
import type { PublicPage } from "../../types";
import { projectFile } from "./lib";
import type { IconKind, OpenFile } from "./view";

export interface Entry {
  key: string;
  file: string;
  human: string;
  icon: IconKind;
  depth: number;
  current: boolean;
  count?: number;
  /** A page of a multi-page portfolio... */
  to?: Route;
  /** ...or a pane on this page. */
  id?: string;
}

/** One page: every file on screen, the one being read marked current. */
export function fileEntries(files: OpenFile[], active: string): Entry[] {
  return files.map((file) => ({
    key: file.id,
    file: file.file.replace(/^projects\/(?=.)/, ""),
    human: file.human,
    icon: file.icon,
    depth: file.depth,
    current: file.id === active,
    id: file.id,
    count:
      file.file === "projects/"
        ? files.filter((other) => other.depth > 0).length
        : undefined,
  }));
}

function isCurrent(route: Route, to: Route): boolean {
  if (to.page === "project")
    return route.page === "project" && route.path === to.path;
  return route.page === to.page;
}

/** Several pages: each page a file, its projects inside projects/. */
export function pageEntries(page: PublicPage, route: Route): Entry[] {
  const about =
    visible(page, "about") ||
    visible(page, "expertise") ||
    visible(page, "experience") ||
    visible(page, "testimonials");
  const work = visible(page, "projects");
  const rows: (Omit<Entry, "current"> | null)[] = [
    {
      key: "home",
      file: "README.md",
      human: "Home",
      icon: "md",
      depth: 0,
      to: { page: "home" },
    },
    about
      ? {
          key: "about",
          file: "about.md",
          human: "About",
          icon: "md",
          depth: 0,
          to: { page: "about" },
        }
      : null,
    work
      ? {
          key: "work",
          file: "projects/",
          human: "Work",
          icon: "dir",
          depth: 0,
          count: page.projects.length,
          to: { page: "work" },
        }
      : null,
    ...(work
      ? page.projects.map((project) => ({
          key: `p-${project.id}`,
          file: projectFile(project),
          human: project.name,
          icon: "md" as const,
          depth: 1,
          to: { page: "project" as const, path: project.path },
        }))
      : []),
    visible(page, "contact")
      ? {
          key: "contact",
          file: "contact.sh",
          human: "Contact",
          icon: "sh",
          depth: 0,
          to: { page: "contact" },
        }
      : null,
  ];
  return rows
    .filter((row): row is Omit<Entry, "current"> => row !== null)
    .map((row) => ({
      ...row,
      current: Boolean(row.to && isCurrent(route, row.to)),
    }));
}
