/** The editor's building blocks: panes with tabs, code lines, tokens and prompts. */
import { GitBranch } from "lucide-react";
import type { ElementType, ReactNode } from "react";
import type { PublicPage } from "../../types";
import { depth, handle, hostName } from "./lib";
import { fileProps, type IconKind } from "./view";

export function FileIcon({ kind }: { kind: IconKind }) {
  return <span className={`tm-ic tm-ic-${kind}`} aria-hidden />;
}

/** Code-only decoration: hidden from screen readers and in Normal view. */
export function Tok({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span aria-hidden className={`tm-tok ${className}`}>
      {children}
    </span>
  );
}

const NUMBER = /(\d[\d,.]*(?:\s?(?:%|x|k|million|billion))?)/g;

/** Text with its figures lit, the way an editor colours number literals. */
export function Nums({ text }: { text: string }) {
  const parts = text.split(NUMBER);
  return (
    <>
      {parts.map((part, index) =>
        index % 2 ? (
          <span key={index} className="tm-num">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** An empty code line, only in Code view. */
export function Blank() {
  return <div className="tm-ln tm-code-only" aria-hidden />;
}

/** A plain line of code, only in Code view. */
export function CodeLine({
  level = 0,
  children,
  add = false,
}: {
  level?: number;
  children: ReactNode;
  add?: boolean;
}) {
  return (
    <div
      className={`tm-ln tm-code-only ${add ? "tm-add" : ""}`}
      style={depth(level)}
      aria-hidden
    >
      {children}
    </div>
  );
}

interface PaneProps {
  id: string;
  file: string;
  human: string;
  icon: IconKind;
  lang: string;
  label: string;
  meta?: ReactNode;
  as?: ElementType;
  level?: number;
  className?: string;
  children: ReactNode;
}

/** A file: a sticky tab strip, then its body. */
export function Pane({
  id,
  file,
  human,
  icon,
  lang,
  label,
  meta,
  as: Tag = "section",
  level = 0,
  className = "",
  children,
}: PaneProps) {
  return (
    <Tag
      id={id}
      className={`tm-pane ${className}`}
      aria-labelledby={label}
      {...fileProps({ file, human, icon, lang, depth: level })}
    >
      <div className="tm-tabs" aria-hidden>
        <div className="tm-tab tm-on">
          <FileIcon kind={icon} />
          {file.split("/").pop()}
          <span className="tm-x">×</span>
        </div>
        <div className="tm-meta">{meta ?? <span>{lang}</span>}</div>
      </div>
      {children}
    </Tag>
  );
}

/** The terminal window's title bar. */
export function TermBar({
  title,
  icon,
  size,
}: {
  title: string;
  icon: IconKind;
  size: string;
}) {
  return (
    <div className="tm-term-bar" aria-hidden>
      <div className="tm-lights">
        <i />
        <i />
        <i />
      </div>
      <div className="tm-title">
        <FileIcon kind={icon} />
        {title}
      </div>
      <div className="tm-size">{size}</div>
    </div>
  );
}

/** A shell prompt: who, where, the branch, then the command. */
export function Prompt({
  page,
  user,
  command,
  caret = false,
  className = "",
}: {
  page: PublicPage;
  user?: string;
  command?: string;
  caret?: boolean;
  className?: string;
}) {
  const host = hostName(page);
  return (
    <div className={`tm-prompt ${className}`} aria-hidden>
      <span className="tm-u">{user ?? handle(page)}</span>
      {host && <span className="tm-host">at {host}</span>}
      <span className="tm-d">~/portfolio</span>
      <span className="tm-g">
        <GitBranch className="tm-branch" />
        main
      </span>
      <span className="tm-arrow">❯</span>
      {command !== undefined && <span className="tm-cmd">{command}</span>}
      {caret && <span className="tm-caret" />}
    </div>
  );
}

/** A section heading inside a file, with its markdown or comment mark. */
export function Heading({
  id,
  mark,
  children,
  as: Tag = "h2",
}: {
  id: string;
  mark: string;
  children: ReactNode;
  as?: ElementType;
}) {
  return (
    <Tag className="tm-ln tm-h2" id={id}>
      <Tok className="tm-mk">{mark}</Tok>
      {children}
    </Tag>
  );
}
