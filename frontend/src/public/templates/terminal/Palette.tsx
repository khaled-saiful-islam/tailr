/** The command palette: type to jump to a file or run a command. */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { FileIcon } from "./shared";
import type { IconKind } from "./view";

export interface Command {
  key: string;
  group: "Files" | "Commands";
  label: string;
  detail?: string;
  icon?: IconKind;
  glyph?: ReactNode;
  run: () => void;
}

/** Fuzzy match: every typed letter, in order. Returns where they matched. */
function match(text: string, query: string): number[] | null {
  const wanted = query.toLowerCase().replace(/\s+/g, "");
  const lower = text.toLowerCase();
  const hits: number[] = [];
  let from = 0;
  for (const letter of wanted) {
    const at = lower.indexOf(letter, from);
    if (at < 0) return null;
    hits.push(at);
    from = at + 1;
  }
  return hits;
}

const GROUPS: Command["group"][] = ["Files", "Commands"];

/** How far apart the matched letters are: tighter matches rank first. */
function spread(hits: number[]): number {
  return hits.length ? (hits[hits.length - 1] ?? 0) - (hits[0] ?? 0) : 0;
}

function Marked({ text, hits }: { text: string; hits: number[] }) {
  if (!hits.length) return <>{text}</>;
  const set = new Set(hits);
  return (
    <>
      {[...text].map((letter, index) =>
        set.has(index) ? <mark key={index}>{letter}</mark> : letter,
      )}
    </>
  );
}

export function Palette({
  commands,
  onClose,
}: {
  commands: Command[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const results = useMemo(
    () =>
      commands
        .map((command) => ({ command, hits: match(command.label, query) }))
        .filter(
          (row): row is { command: Command; hits: number[] } =>
            row.hits !== null,
        )
        .map((row, order) => ({ ...row, order, span: spread(row.hits) }))
        .sort(
          (a, b) =>
            GROUPS.indexOf(a.command.group) - GROUPS.indexOf(b.command.group) ||
            a.span - b.span ||
            a.order - b.order,
        ),
    [commands, query],
  );
  const selected = results[Math.min(index, results.length - 1)];

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    list.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [index, query]);

  const run = (command: Command) => {
    onClose();
    command.run();
  };

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    const count = results.length;
    if (event.key === "ArrowDown" && count) {
      event.preventDefault();
      setIndex((at) => (Math.min(at, count - 1) + 1) % count);
    } else if (event.key === "ArrowUp" && count) {
      event.preventDefault();
      setIndex((at) => (Math.min(at, count - 1) - 1 + count) % count);
    } else if (event.key === "Enter" && selected) {
      event.preventDefault();
      run(selected.command);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "Tab") {
      event.preventDefault();
    }
  };

  return (
    <>
      <div className="tm-pal-backdrop" onClick={onClose} aria-hidden />
      <div
        className="tm-pal"
        role="dialog"
        aria-modal="true"
        aria-label="Jump to"
      >
        <div className="tm-pal-in">
          <span className="tm-chevron" aria-hidden>
            ❯
          </span>
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls="tm-pal-list"
            aria-autocomplete="list"
            aria-activedescendant={
              selected ? `tm-opt-${selected.command.key}` : undefined
            }
            aria-label="Jump to a file or run a command"
            placeholder="Jump to a file or run a command"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setIndex(0);
            }}
            onKeyDown={onKey}
          />
          <kbd aria-hidden>esc</kbd>
        </div>
        <ul
          id="tm-pal-list"
          role="listbox"
          aria-label="Results"
          className="tm-pal-list"
          ref={list}
        >
          {results.map(({ command, hits }, at) => {
            const header = results[at - 1]?.command.group !== command.group;
            const on = command === selected?.command;
            return [
              header && (
                <li
                  key={`g-${command.group}`}
                  role="presentation"
                  className="tm-pal-group"
                >
                  {command.group}
                </li>
              ),
              <li
                key={command.key}
                id={`tm-opt-${command.key}`}
                role="option"
                aria-selected={on}
                className="tm-pal-opt"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => run(command)}
              >
                {command.icon ? (
                  <FileIcon kind={command.icon} />
                ) : (
                  <span className="tm-glyph" aria-hidden>
                    {command.glyph}
                  </span>
                )}
                <span className="tm-lbl">
                  <span className={command.icon ? "tm-file" : ""}>
                    <Marked text={command.label} hits={hits} />
                  </span>
                  {command.detail && (
                    <span className="tm-what">{command.detail}</span>
                  )}
                </span>
                <span className="tm-hint" aria-hidden>
                  ↵
                </span>
              </li>,
            ];
          })}
        </ul>
        {!results.length && (
          <p className="tm-pal-empty">No matches for “{query}”.</p>
        )}
        <div className="tm-pal-foot" aria-hidden>
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> move
          </span>
          <span>
            <kbd>↵</kbd> open
          </span>
          <span>
            <kbd>esc</kbd> close
          </span>
        </div>
      </div>
    </>
  );
}
