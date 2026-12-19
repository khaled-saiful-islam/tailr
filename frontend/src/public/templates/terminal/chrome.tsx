/** The editor around the files: title bar, explorer and status bar. */
import { AlignLeft, CodeXml, GitBranch, Search } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { availabilityText } from "../../format";
import { ModeAction, ShareAction } from "../../parts/actions";
import { visible } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import type { Entry } from "./entries";
import { primary } from "./lib";
import { FileIcon } from "./shared";
import { jump, useTerminal } from "./view";

function Brand({ page }: KitProps) {
  return (
    <PortfolioLink
      to={{ page: "home" }}
      className="tm-brand"
      ariaLabel={`${page.name}, home`}
    >
      <span className="tm-brand-mark" aria-hidden>
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 4.5 6.5 8 3 11.5" />
          <path d="M8.5 12h5" />
        </svg>
      </span>
      <span className="tm-brand-name" aria-hidden>
        {page.slug}
      </span>
    </PortfolioLink>
  );
}

function ViewSwitch() {
  const { view, setView } = useTerminal();
  return (
    <div className="tm-seg" role="group" aria-label="Page view">
      <button
        type="button"
        aria-pressed={view === "code"}
        onClick={() => setView("code")}
      >
        <CodeXml aria-hidden />
        <span className="tm-lbl">Code</span>
        <span className="sr-only"> view</span>
      </button>
      <button
        type="button"
        aria-pressed={view === "normal"}
        onClick={() => setView("normal")}
      >
        <AlignLeft aria-hidden />
        <span className="tm-lbl">Normal</span>
        <span className="sr-only"> view</span>
      </button>
    </div>
  );
}

export function TitleBar(
  props: KitProps & {
    file: string;
    onSearch: () => void;
    searchRef: Ref<HTMLButtonElement>;
    palette: ReactNode;
  },
) {
  const {
    page,
    mode,
    onToggleMode,
    file,
    onSearch,
    searchRef,
    palette,
    preview,
  } = props;
  return (
    <header className="tm-top">
      <Brand {...props} />
      <div className="tm-top-mid">
        <span className="tm-crumb" aria-hidden>
          <span className="tm-crumb-dir">~/portfolio/</span>
          <span className="tm-crumb-file">{file}</span>
        </span>
        <button
          ref={searchRef}
          type="button"
          className="tm-search"
          onClick={onSearch}
          aria-haspopup="dialog"
          aria-label={
            preview
              ? "Search or jump to a section"
              : "Search or jump to a section (Command K)"
          }
        >
          <Search aria-hidden />
          <span>Search or jump to…</span>
          {!preview && <kbd aria-hidden>⌘K</kbd>}
        </button>
      </div>
      <div className="tm-top-end">
        <ViewSwitch />
        <ModeAction
          mode={mode}
          onToggle={onToggleMode}
          className="tm-icon-btn"
        />
        {visible(page, "contact") && (
          <PortfolioLink
            to={{ page: "contact" }}
            className={`${primary} tm-top-cta`}
          >
            Get in touch
          </PortfolioLink>
        )}
      </div>
      {palette}
    </header>
  );
}

function EntryLink({ entry }: { entry: Entry }) {
  const inner = (
    <>
      <FileIcon kind={entry.icon} />
      <span className="tm-code-name">{entry.file}</span>
      <span className="tm-human">{entry.human}</span>
      {entry.count !== undefined && (
        <span className="tm-dim" aria-hidden>
          {entry.count}
        </span>
      )}
    </>
  );
  const className = `tm-f ${entry.depth ? "tm-sub-f" : ""} ${entry.current ? "tm-cur" : ""}`;
  if (entry.to)
    return (
      <PortfolioLink to={entry.to} className={className}>
        {inner}
        {entry.current && <span className="sr-only"> (current page)</span>}
      </PortfolioLink>
    );
  return (
    <a
      href={`#${entry.id}`}
      className={className}
      aria-current={entry.current ? "location" : undefined}
      onClick={(event) => {
        event.preventDefault();
        if (entry.id) jump(entry.id);
      }}
    >
      {inner}
    </a>
  );
}

export function Explorer({
  page,
  entries,
  outline,
}: KitProps & { entries: Entry[]; outline: { id: string; label: string }[] }) {
  const available = availabilityText(page);
  return (
    <nav className="tm-side" aria-label="Sections">
      <div className="tm-side-scroll">
        <div className="tm-side-title" aria-hidden>
          <span className="tm-code-only">Explorer</span>
          <span className="tm-normal-only">On this page</span>
        </div>
        <div className="tm-tree-root tm-code-only" aria-hidden>
          {page.slug}
        </div>
        <ul className="tm-tree">
          {entries.map((entry) => (
            <li key={entry.key}>
              <EntryLink entry={entry} />
            </li>
          ))}
        </ul>
        {outline.length > 1 && (
          <div className="tm-outline tm-code-only">
            <div className="tm-side-title" aria-hidden>
              <span>Outline</span>
            </div>
            <ul>
              {outline.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden
                    onClick={() => jump(item.id)}
                  >
                    <span className="tm-sym">◇</span>
                    <span className="tm-lbl">{item.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {available && (
        <div className="tm-side-foot">
          <p className="tm-open-to">
            <span className="tm-pulse" aria-hidden />
            {available}
          </p>
        </div>
      )}
    </nav>
  );
}

export function StatusBar({
  page,
  file,
  lang,
  onSearch,
}: KitProps & { file: string; lang: string; onSearch: () => void }) {
  const available = availabilityText(page);
  return (
    <div className="tm-status">
      {available && visible(page, "contact") ? (
        <PortfolioLink to={{ page: "contact" }} className="tm-avail">
          <span className="tm-pulse" aria-hidden />
          {available.split(":")[0]}
        </PortfolioLink>
      ) : available ? (
        <span className="tm-avail">
          <span className="tm-pulse" aria-hidden />
          {available.split(":")[0]}
        </span>
      ) : null}
      <span className="tm-code-only tm-hide-md" aria-hidden>
        <GitBranch />
        main
      </span>
      <span className="tm-code-only" aria-hidden>
        {file}
      </span>
      <span className="tm-grow" />
      {page.location && <span className="tm-hide-md">{page.location}</span>}
      <span className="tm-code-only tm-hide-md" aria-hidden>
        {lang}
      </span>
      <span className="tm-code-only tm-hide-md" aria-hidden>
        UTF-8
      </span>
      <ShareAction
        page={page}
        up
        className="tm-sb-btn"
        menuClassName="tm-menu"
      />
      <button
        type="button"
        className="tm-sb-btn"
        onClick={onSearch}
        aria-haspopup="dialog"
      >
        <Search aria-hidden />
        Jump to
      </button>
    </div>
  );
}
