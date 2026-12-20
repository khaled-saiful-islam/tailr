/**
 * An answer's text as React elements, never as HTML: paragraphs, numbered and bulleted
 * lists, code blocks and inline code, bold, and [n] marks linked to source n. Text that
 * looks like HTML prints as text. Built for text that is still arriving: an unclosed code
 * block shows as code until its closing fence comes.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { ChatSource } from "../types";

type Block =
  | { kind: "p"; lines: string[] }
  | { kind: "ol"; items: string[]; start: number }
  | { kind: "ul"; items: string[] }
  | { kind: "code"; code: string };

const NUMBERED = /^\s*(\d+)[.)]\s+(.*)$/;
const BULLETED = /^\s*[-*•]\s+(.*)$/;
const HEADING = /^\s*#{1,6}\s+/;
const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\[\d+(?:\s*,\s*\d+)*\])/g;

function lineBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const last = () => blocks[blocks.length - 1];
  for (const raw of text.split("\n")) {
    const line = raw.replace(HEADING, "");
    const numbered = NUMBERED.exec(line);
    const bulleted = numbered ? null : BULLETED.exec(line);
    const open = last();
    if (!line.trim()) {
      if (open && open.kind !== "code") blocks.push({ kind: "p", lines: [] });
    } else if (numbered) {
      if (open?.kind === "ol") open.items.push(numbered[2] ?? "");
      else
        blocks.push({
          kind: "ol",
          items: [numbered[2] ?? ""],
          start: Number(numbered[1]),
        });
    } else if (bulleted) {
      if (open?.kind === "ul") open.items.push(bulleted[1] ?? "");
      else blocks.push({ kind: "ul", items: [bulleted[1] ?? ""] });
    } else if (open?.kind === "p") {
      open.lines.push(line);
    } else {
      blocks.push({ kind: "p", lines: [line] });
    }
  }
  return blocks.filter((block) => block.kind !== "p" || block.lines.length > 0);
}

/** Prose and fenced code, in order. Splitting on the fence alternates prose and code. */
function toBlocks(text: string): Block[] {
  return text.split("```").flatMap((part, index): Block[] => {
    if (index % 2 === 0) return lineBlocks(part);
    const code = part.replace(/^[\w+.-]*\n/, "").replace(/\n$/, "");
    return code ? [{ kind: "code", code }] : [];
  });
}

function Citation({ source }: { source: ChatSource }) {
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noreferrer"
      aria-label={`Source ${source.number}: ${source.name} (opens in a new tab)`}
      className="ml-px align-super text-[0.75rem] font-bold text-teal-deep no-underline hover:underline"
    >
      {source.number}
    </a>
  );
}

/** The sources an [n] or [n, m] mark names, or null if any isn't one of them. */
function citedSources(
  mark: string,
  sources: ChatSource[],
): ChatSource[] | null {
  const found = mark
    .slice(1, -1)
    .split(",")
    .map((n) => sources.find((source) => source.number === Number(n.trim())));
  return found.every((source) => source !== undefined)
    ? (found as ChatSource[])
    : null;
}

function Inline({ text, sources }: { text: string; sources: ChatSource[] }) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const match of text.matchAll(INLINE)) {
    const [whole, code, bold, cite] = match;
    const start = match.index ?? 0;
    const linked = cite ? citedSources(cite, sources) : null;
    // A mark sits right after its word: "faster [1]." prints "faster¹."
    const before = text.slice(at, start);
    if (before) parts.push(linked ? before.trimEnd() : before);
    if (code) {
      parts.push(
        <code
          key={start}
          className="rounded-[3px] bg-surface-2 px-1 font-mono text-[0.875em]"
        >
          {code.slice(1, -1)}
        </code>,
      );
    } else if (bold) {
      parts.push(<strong key={start}>{bold.slice(2, -2)}</strong>);
    } else if (linked) {
      linked.forEach((source, i) =>
        parts.push(<Citation key={`${start}-${i}`} source={source} />),
      );
    } else {
      parts.push(whole);
    }
    at = start + whole.length;
  }
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}

export function AnswerText({
  text,
  sources,
  writing = false,
}: {
  text: string;
  sources: ChatSource[];
  /** Still arriving: a pink caret follows the last word. */
  writing?: boolean;
}) {
  const blocks = toBlocks(text);
  return (
    <div
      className={cn(
        "max-w-[42rem] break-words text-[1.0625rem] leading-relaxed [&>*+*]:mt-2.5",
        writing &&
          "[&>:last-child]:after:ml-0.5 [&>:last-child]:after:inline-block [&>:last-child]:after:h-[1.1em] [&>:last-child]:after:w-0.5 [&>:last-child]:after:bg-pink [&>:last-child]:after:align-[-3px] [&>:last-child]:after:content-['']",
      )}
    >
      {blocks.map((block, index) => {
        switch (block.kind) {
          case "code":
            return (
              <pre
                key={index}
                className="overflow-x-auto rounded-[3px] bg-surface-2 px-4 py-3 text-[0.875rem] leading-normal"
              >
                <code className="font-mono">{block.code}</code>
              </pre>
            );
          case "ol":
            return (
              <ol
                key={index}
                start={block.start}
                className="list-decimal space-y-1 pl-6"
              >
                {block.items.map((item, i) => (
                  <li key={i}>
                    <Inline text={item} sources={sources} />
                  </li>
                ))}
              </ol>
            );
          case "ul":
            return (
              <ul
                key={index}
                className="list-disc space-y-1 pl-6 marker:text-pink-deep"
              >
                {block.items.map((item, i) => (
                  <li key={i}>
                    <Inline text={item} sources={sources} />
                  </li>
                ))}
              </ul>
            );
          default:
            return (
              <p key={index}>
                <Inline text={block.lines.join(" ")} sources={sources} />
              </p>
            );
        }
      })}
    </div>
  );
}
