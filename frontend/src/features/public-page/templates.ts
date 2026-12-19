/** The website designs offered in the editor, in the order they're shown. */
import type { PageDraft } from "./draft";

export interface TemplateChoice {
  key: PageDraft["template"];
  name: string;
  idea: string;
  suits: string;
}

export const TEMPLATE_CHOICES: TemplateChoice[] = [
  {
    key: "blueprint",
    name: "Blueprint",
    idea: "A technical spec sheet. Your career as a commit graph.",
    suits: "Engineers, data, IT",
  },
  {
    key: "poster",
    name: "Poster",
    idea: "Bold and graphic. Leads with what you've achieved.",
    suits: "Graduates, interns, career switchers",
  },
  {
    key: "stamp",
    name: "Stamp",
    idea: "Loud print: thick ink, hard shadows, a red stamp.",
    suits: "Developers, makers, creators",
  },
  {
    key: "bento",
    name: "Bento",
    idea: "Who you are at a glance, in tiles: role, stack, projects and numbers.",
    suits: "Product, engineering, generalists",
  },
  {
    key: "terminal",
    name: "Terminal",
    idea: "A code editor for developers, with a plain view for everyone else.",
    suits: "Developers, engineers, DevOps",
  },
  {
    key: "parallax",
    name: "Parallax",
    idea: "A cinematic one-page scroll with your story in layers.",
    suits: "Designers, creatives, storytellers",
  },
];
