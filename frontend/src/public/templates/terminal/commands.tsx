/** What the palette can do: open any file, switch view or mode, get in touch. */
import { AlignLeft, CodeXml, Download, Mail, Moon, Sun } from "lucide-react";
import { visible } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import type { Route } from "../../portfolio/routing";
import type { PublicPage } from "../../types";
import type { Entry } from "./entries";
import type { Command } from "./Palette";
import { jump, type View } from "./view";

function download(page: PublicPage): void {
  if (!page.cv_url) return;
  const link = document.createElement("a");
  link.href = page.cv_url;
  link.download = `${page.slug}-CV.pdf`;
  link.click();
}

export function commandsFor({
  page,
  mode,
  onToggleMode,
  preview,
  entries,
  view,
  setView,
  go,
}: KitProps & {
  entries: Entry[];
  view: View;
  setView: (view: View) => void;
  go: (route: Route) => void;
}): Command[] {
  const normal = view === "normal";
  const files: Command[] = entries.map((entry) => ({
    key: `f-${entry.key}`,
    group: "Files",
    label: normal ? entry.human : entry.file,
    detail: normal ? undefined : entry.human,
    icon: entry.icon,
    run: () => {
      if (entry.to) go(entry.to);
      else if (entry.id) jump(entry.id);
    },
  }));
  const actions: (Command | null)[] = [
    {
      key: "view",
      group: "Commands",
      label: normal ? "Switch to Code view" : "Switch to Normal view",
      glyph: normal ? <CodeXml /> : <AlignLeft />,
      run: () => setView(normal ? "code" : "normal"),
    },
    {
      key: "mode",
      group: "Commands",
      label: `Switch to ${mode === "dark" ? "light" : "dark"} mode`,
      glyph: mode === "dark" ? <Sun /> : <Moon />,
      run: onToggleMode,
    },
    visible(page, "contact")
      ? {
          key: "contact",
          group: "Commands",
          label: "Get in touch",
          glyph: <Mail />,
          run: () => go({ page: "contact" }),
        }
      : null,
    page.cv_url && !preview
      ? {
          key: "cv",
          group: "Commands",
          label: "Download CV",
          glyph: <Download />,
          run: () => download(page),
        }
      : null,
  ];
  return [
    ...files,
    ...actions.filter((action): action is Command => action !== null),
  ];
}
