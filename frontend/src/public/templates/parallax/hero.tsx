/**
 * The opening scene: a round portrait with the availability ring on its edge, the
 * name set once below it at the section titles' size (each word rising into place
 * as the page opens), and the stage sinking away as you scroll.
 * On a phone the same pieces stack in a column, with nothing on top of the face.
 */
import { Fragment, type CSSProperties } from "react";
import { shows } from "../../format";
import type { KitProps } from "../../portfolio/PortfolioSite";
import type { PublicPage } from "../../types";
import { place } from "../bento/place";
import { useLocalTime } from "../bento/useLocalTime";
import { heroLine, ringText, roleLine } from "./lib";
import { Portrait } from "./shared";

const RING_RADIUS = 54;
const RING_ROOM = 2 * Math.PI * RING_RADIUS - 14;

/** The last two words of the line set in serif italic, the rest plain. */
function Lead({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  if (words.length < 4) return <p className="plx-lead">{text}</p>;
  return (
    <p className="plx-lead">
      {words.slice(0, -2).join(" ")} <em>{words.slice(-2).join(" ")}</em>
    </p>
  );
}

function Badge({ text }: { text: string }) {
  return (
    <div className="plx-badge" aria-hidden>
      <svg viewBox="0 0 132 132" className="plx-badge-ring">
        <defs>
          <path
            id="plx-ring"
            d={`M66,66 m-${RING_RADIUS},0 a${RING_RADIUS},${RING_RADIUS} 0 1,1 ${RING_RADIUS * 2},0 a${RING_RADIUS},${RING_RADIUS} 0 1,1 -${RING_RADIUS * 2},0`}
          />
        </defs>
        <text>
          <textPath
            href="#plx-ring"
            textLength={RING_ROOM}
            lengthAdjust="spacingAndGlyphs"
          >
            {text} ·
          </textPath>
        </text>
      </svg>
      <span className="plx-badge-core" />
    </div>
  );
}

function Based({ page }: { page: PublicPage }) {
  const where = place(page.location);
  const time = useLocalTime(where?.zone ?? null);
  if (!page.location) return null;
  return (
    <div className="plx-hero-meta">
      <p className="plx-label">Based in</p>
      <p className="plx-hero-place">{page.location}</p>
      {time && (
        <p className="plx-hero-time">
          {time.hours}:{time.minutes} local time
        </p>
      )}
    </div>
  );
}

function NowCard({ page }: { page: PublicPage }) {
  const figure = shows(page, "highlights") ? page.highlights[0] : undefined;
  if (!page.currently && !figure) return null;
  return (
    <aside className="plx-hero-card" aria-label="Right now">
      <p className="plx-label">Currently</p>
      {page.currently && <p className="plx-card-now">{page.currently}</p>}
      {figure && (
        <p className="plx-card-fig">
          <strong>{figure.value}</strong> {figure.label}
        </p>
      )}
    </aside>
  );
}

export function Hero({ page }: KitProps) {
  const ring = ringText(page);
  const role = roleLine(page);
  const line = heroLine(page);
  const name = page.name.trim();
  const words = name.split(/\s+/);
  const longest = Math.max(...words.map((word) => word.length));
  return (
    <section
      className="plx-hero"
      data-plx="exit"
      aria-labelledby="plx-name"
      style={
        {
          "--len": Math.max(name.length, 6),
          "--word": Math.max(longest, 4),
        } as CSSProperties
      }
    >
      <h1 id="plx-name" className="plx-sr">
        <span>{name}</span>
        {role && <span>, {role}</span>}
      </h1>
      <div className="plx-hero-stage">
        <div className="plx-hero-back" aria-hidden />
        <div className="plx-hero-side">
          <Based page={page} />
          <NowCard page={page} />
        </div>
        <div className="plx-hero-portrait">
          <div className="plx-arch">
            <Portrait page={page} eager />
          </div>
          {ring && <Badge text={ring} />}
        </div>
        <div className="plx-hero-intro">
          {role && <p className="plx-label plx-hero-role">{role}</p>}
          {line && <Lead text={line} />}
        </div>
        <div className="plx-hero-name" aria-hidden>
          {words.map((word, index) => (
            // The space keeps the words apart when the name is copied; the row ignores it.
            <Fragment key={`${word}-${index}`}>
              {index > 0 && " "}
              <span className="plx-name-word">
                <span style={{ "--i": index } as CSSProperties}>{word}</span>
              </span>
            </Fragment>
          ))}
        </div>
        <div className="plx-hero-dim" aria-hidden />
      </div>
    </section>
  );
}
