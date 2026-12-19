/**
 * About as chapters: the section pins and the story slides sideways a chapter at a time,
 * each one holding still while its words light up, then the quick facts. A giant outlined
 * number drifts behind each chapter; the count in the corner rolls like a reel.
 */
import type { CSSProperties } from "react";
import type { QuickFact } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import { aboutFacts, chapters, type Chapter, type Mark } from "./about-data";
import { pad } from "./lib";
import { LitWords } from "./shared";

type Token = { text: string; word: number | null };

/** Each mark's words numbered across the whole chapter, so they light up in reading order. */
function tokenize(marks: Mark[]): {
  parts: { hl: boolean; tokens: Token[] }[];
  total: number;
} {
  const parts = marks.map((mark) => ({
    hl: mark.hl,
    pieces: mark.text.split(/(\s+)/).filter(Boolean),
  }));
  const counts = parts.map(
    (part) => part.pieces.filter((piece) => piece.trim()).length,
  );
  const starts = counts.map((_, index) =>
    counts.slice(0, index).reduce((sum, n) => sum + n, 0),
  );
  return {
    total: counts.reduce((sum, n) => sum + n, 0),
    parts: parts.map((part, index) => {
      const words = part.pieces.map((piece) => Boolean(piece.trim()));
      return {
        hl: part.hl,
        tokens: part.pieces.map((text, at) => ({
          text,
          word: words[at]
            ? starts[index]! + words.slice(0, at).filter(Boolean).length
            : null,
        })),
      };
    }),
  };
}

function Words({ marks }: { marks: Mark[] }) {
  const { parts, total } = tokenize(marks);
  return (
    <span aria-hidden style={{ "--n": total } as CSSProperties}>
      {parts.map((part, index) => {
        const tokens = part.tokens.map((token, at) =>
          token.word === null ? (
            token.text
          ) : (
            <span
              key={at}
              className="plx-ab-w"
              style={{ "--i": token.word } as CSSProperties}
            >
              {token.text}
            </span>
          ),
        );
        return part.hl ? (
          <em key={index}>{tokens}</em>
        ) : (
          <span key={index}>{tokens}</span>
        );
      })}
    </span>
  );
}

function ChapterPanel({ chapter, index }: { chapter: Chapter; index: number }) {
  return (
    <article
      className="plx-ab-panel"
      aria-label={chapter.kicker}
      style={{ "--j": index } as CSSProperties}
    >
      <span className="plx-ab-num" aria-hidden>
        {pad(index + 1)}
      </span>
      <p className="plx-ab-kicker">{chapter.kicker}</p>
      <p className={`plx-ab-text plx-ab-${chapter.size}`}>
        <span className="plx-sr">{chapter.text}</span>
        <Words marks={chapter.marks} />
      </p>
      {chapter.chips.length > 0 && (
        <ul className="plx-ab-chips">
          {chapter.chips.map((chip, at) => (
            <li
              key={chip.label}
              className={chip.live ? "is-live" : undefined}
              style={{ "--c": at } as CSSProperties}
            >
              {chip.live && <span className="plx-sr">Live: </span>}
              {chip.label}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function FactsPanel({ facts, index }: { facts: QuickFact[]; index: number }) {
  return (
    <article
      className="plx-ab-panel"
      aria-label="Quick facts"
      style={{ "--j": index } as CSSProperties}
    >
      <span className="plx-ab-num" aria-hidden>
        {pad(index + 1)}
      </span>
      <p className="plx-ab-kicker">Quick facts</p>
      <dl className="plx-ab-facts">
        {facts.map((fact, at) => (
          <div key={fact.label} style={{ "--c": at } as CSSProperties}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

/** On a multi-page site's home: the first chapter and a way to the rest. */
function Teaser({ lead }: { lead: string }) {
  return (
    <section className="plx-about" aria-labelledby="plx-about-title">
      <div className="plx-wrap">
        <h2 id="plx-about-title" className="plx-label plx-dot-label">
          About
        </h2>
        {lead && <LitWords text={lead} className="plx-statement" />}
        <PortfolioLink to={{ page: "about" }} className="plx-pill plx-all">
          More about me <span aria-hidden>→</span>
        </PortfolioLink>
      </div>
    </section>
  );
}

export function About({ page, teaser }: KitProps & { teaser?: boolean }) {
  const story = chapters(page);
  if (teaser) return <Teaser lead={story[0]?.text ?? ""} />;
  const facts = aboutFacts(page);
  const total = story.length + (facts.length ? 1 : 0);
  if (!total) return null;
  return (
    <section
      className="plx-ab"
      aria-labelledby="plx-about-title"
      data-plx="pin"
      data-steps={total - 1}
      style={{ "--np": total, "--last": total - 1 } as CSSProperties}
    >
      <div className="plx-ab-pin" data-plx-pin>
        <div className="plx-wrap plx-ab-top">
          <h2 id="plx-about-title" className="plx-label plx-dot-label">
            About
          </h2>
          {total > 1 && (
            <span className="plx-ab-count" aria-hidden>
              <span className="plx-ab-reel">
                {Array.from({ length: total }, (_, index) => (
                  <span key={index}>{pad(index + 1)}</span>
                ))}
              </span>
              — {pad(total)}
            </span>
          )}
        </div>
        <div className="plx-ab-track">
          {story.map((chapter, index) => (
            <ChapterPanel
              key={chapter.kicker}
              chapter={chapter}
              index={index}
            />
          ))}
          {facts.length > 0 && (
            <FactsPanel facts={facts} index={story.length} />
          )}
        </div>
        {total > 1 && (
          <div className="plx-ab-bar" aria-hidden>
            <i />
          </div>
        )}
      </div>
    </section>
  );
}
