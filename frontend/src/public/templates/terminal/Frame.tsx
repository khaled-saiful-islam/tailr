/** The editor: title bar, explorer, the open files, a status bar and a palette. */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { lastUpdated } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { MadeWithTailr } from "../../parts/actions";
import { MobileBar } from "../../parts/MobileBar";
import { useRoute } from "../../portfolio/routing";
import { Explorer, StatusBar, TitleBar } from "./chrome";
import { commandsFor } from "./commands";
import { fileEntries, pageEntries } from "./entries";
import { Palette } from "./Palette";
import { useActiveFile, useOpenFiles } from "./spy";
import { TerminalContext, type View } from "./view";

/** Below this width the page opens in Normal view: phones read it as a plain page. */
const PHONE = 640;

export function Frame(props: KitProps & { children: ReactNode }) {
  const { page, preview = false, children } = props;
  const root = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const search = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<View>("code");
  const [palette, setPalette] = useState(false);
  const { route, onePage, go } = useRoute();

  useLayoutEffect(() => {
    const width = root.current?.offsetWidth ?? 0;
    if (width > 0 && width < PHONE) setView("normal");
  }, []);

  const files = useOpenFiles(main);
  const { active, outline } = useActiveFile(root, files);
  const current = files.find((file) => file.id === active) ?? files[0];

  const close = useCallback(() => {
    setPalette(false);
    search.current?.focus();
  }, []);

  // ⌘K only on the published page: in the owner's preview it belongs to the editor.
  useEffect(() => {
    if (preview) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview]);

  const entries = onePage
    ? fileEntries(files, current?.id ?? "")
    : pageEntries(page, route);
  const commands = commandsFor({ ...props, entries, view, setView, go });
  const context = useMemo(() => ({ view, setView, preview }), [view, preview]);

  return (
    <TerminalContext.Provider value={context}>
      <div
        ref={root}
        className="tm"
        data-view={view}
        data-preview={preview || undefined}
      >
        <a
          className="tm-skip"
          href="#tm-main"
          onClick={(event) => {
            event.preventDefault();
            main.current?.focus();
          }}
        >
          Skip to content
        </a>
        <div className="tm-backdrop" aria-hidden />
        <TitleBar
          {...props}
          file={current?.file ?? "README.md"}
          onSearch={() => setPalette(true)}
          searchRef={search}
          palette={palette && <Palette commands={commands} onClose={close} />}
        />
        <div className="tm-shell">
          <Explorer {...props} entries={entries} outline={outline} />
          <main id="tm-main" ref={main} tabIndex={-1} className="tm-main">
            <div className="tm-col tm-stack">{children}</div>
            <footer className="tm-foot">
              <span>
                <span className="tm-code-only" aria-hidden>
                  {"// "}
                </span>
                last updated {lastUpdated(page)}
              </span>
              <MadeWithTailr />
            </footer>
          </main>
        </div>
        <StatusBar
          {...props}
          file={current?.file ?? "README.md"}
          lang={current?.lang ?? ""}
          onSearch={() => setPalette(true)}
        />
        <MobileBar
          {...props}
          bar="tm-mobile-bar"
          primary="tm-mb-primary"
          secondary="tm-mb-secondary"
          menu="tm-menu"
        />
      </div>
    </TerminalContext.Provider>
  );
}
