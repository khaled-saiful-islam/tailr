/** The first screen: who, where, what now, the numbers, the stack and the years, in tiles. */
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  MessageCircle,
} from "lucide-react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { useRef } from "react";
import { currentRole, dateRange, monthYear } from "../../format";
import { CountUp } from "../../motion";
import { ContactAction } from "../../parts/actions";
import { visible } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import { useRoute } from "../../portfolio/routing";
import { Globe } from "./Globe";
import {
  firstName,
  fitRow,
  handle,
  heroFigures,
  monogram,
  splitFigure,
  tenure,
} from "./layout";
import { partOfDay, place, type Place } from "./place";
import { ghost, Label, LinkMark, primary, Tile, type Span } from "./shared";
import { Gantt, Stack } from "./timeline";
import { useLocalTime } from "./useLocalTime";

interface TileProps extends KitProps {
  span: Span;
  index: number;
}

function Intro({ page, span, index }: TileProps) {
  const { onePage } = useRoute();
  const line = page.hero_line ?? page.headline ?? page.name;
  const words = line.split(/\s+/);
  const accent = words.length >= 4 ? words.pop() : null;
  const summary = page.summary && page.summary !== line ? page.summary : null;
  const open = page.availability !== "not_looking";
  return (
    <Tile className="bn-intro" span={span} index={index}>
      <span className="bn-bgfx" aria-hidden />
      <span className="bn-beam" aria-hidden />
      <span className="bn-beam bn-beam-glow" aria-hidden />
      {open && (
        <p className="bn-avail">
          <span className="bn-pulse" aria-hidden />
          <span>
            {page.availability === "open"
              ? "Open to new roles"
              : "Open to the right role"}
            {page.availability_note && (
              <span className="bn-dim"> · {page.availability_note}</span>
            )}
          </span>
        </p>
      )}
      <div className="bn-intro-main">
        <div className="bn-who">
          <h1>{page.name}</h1>
          {page.headline && line !== page.headline && (
            <span className="bn-dim">{page.headline}</span>
          )}
        </div>
        <p className="bn-display" data-fit>
          {words.join(" ")}
          {accent && (
            <>
              {" "}
              <em>{accent}</em>
            </>
          )}
        </p>
        {summary && <p className="bn-intro-sum">{summary}</p>}
      </div>
      <div className="bn-ctas">
        {visible(page, "contact") && (
          <PortfolioLink to={{ page: "contact" }} className={primary}>
            Get in touch <ArrowRight aria-hidden />
          </PortfolioLink>
        )}
        {visible(page, "projects") && (
          <PortfolioLink to={{ page: "work" }} className={ghost}>
            See the work{" "}
            {onePage ? <ArrowDown aria-hidden /> : <ArrowRight aria-hidden />}
          </PortfolioLink>
        )}
      </div>
    </Tile>
  );
}

/** The photo drifts a little against the scroll, inside its frame. */
function Photo({ src, name }: { src: string; name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-14, 14]);
  return (
    <div ref={ref} className="bn-photo-frame">
      <motion.img
        src={src}
        alt={name}
        style={reduce ? undefined : { y }}
        draggable={false}
      />
    </div>
  );
}

function Face({ page, span, index }: TileProps) {
  const [first, last] = monogram(page.name);
  if (!page.photo_url) {
    return (
      <Tile
        className="bn-face bn-monogram"
        span={span}
        index={index}
        label={page.name}
      >
        <span className="bn-grain" aria-hidden />
        <p className="bn-mono-top">
          <span>{firstName(page.name)}</span>
          {page.headline && <span>{page.headline}</span>}
        </p>
        <p className="bn-glyph" aria-hidden>
          {first}
          <span>{last}</span>
        </p>
      </Tile>
    );
  }
  return (
    <Tile className="bn-face bn-photo" span={span} index={index}>
      <Photo src={page.photo_url} name={page.name} />
      <span className="bn-shade" aria-hidden />
      <p className="bn-cap">
        <span className="bn-glass">
          <span className="bn-pulse" aria-hidden />
          Hi, I'm {firstName(page.name)}
        </span>
      </p>
    </Tile>
  );
}

function Where({
  where,
  mode,
  span,
  index,
}: { where: Place } & Pick<TileProps, "mode" | "span" | "index">) {
  const time = useLocalTime(where.zone);
  return (
    <Tile
      className="bn-where"
      span={span}
      index={index}
      label={`Based in ${where.city}`}
    >
      <Globe hour={time ? Math.round(time.hour * 4) / 4 : null} mode={mode} />
      <div className="bn-where-head">
        <Label>based in</Label>
        <p className="bn-city">{where.city}</p>
        {where.region && <p className="bn-city-sub">{where.region}</p>}
      </div>
      {time && (
        <div className="bn-where-foot">
          <p className="bn-clock">
            <time aria-label={`Local time ${time.hours}:${time.minutes}`}>
              {time.hours}:{time.minutes}
              <span aria-hidden>:{time.seconds}</span>
            </time>
          </p>
          <p className="bn-clock-sub">
            {partOfDay(time.hour)} in {where.city} · {time.offset}
          </p>
        </div>
      )}
    </Tile>
  );
}

function Now({ page, span, index }: TileProps) {
  const role = currentRole(page);
  const text =
    page.currently ?? (role ? `${role.title} at ${role.company}` : "");
  const live = Boolean(page.currently || role?.current);
  const since = role?.current
    ? [
        monthYear(role.start) && `Since ${monthYear(role.start)}`,
        tenure(role.start, new Date()),
      ]
        .filter(Boolean)
        .join(" · ")
    : role
      ? dateRange(role.start, role.end, role.current)
      : "";
  return (
    <Tile
      className="bn-now"
      span={span}
      index={index}
      label={live ? "Currently" : "Latest role"}
    >
      <Label live={live}>{live ? "currently" : "latest role"}</Label>
      <p className="bn-now-text">{text}</p>
      {role && (
        <div className="bn-now-meta">
          <span className="bn-co" aria-hidden>
            {role.company[0]?.toUpperCase()}
          </span>
          <span>
            <strong>
              {role.title}
              {page.currently ? `, ${role.company}` : ""}
            </strong>
            {since}
          </span>
        </div>
      )}
    </Tile>
  );
}

function Stats({ page, span, index }: TileProps) {
  const items = heroFigures(page);
  return (
    <Tile className="bn-stats" span={span} index={index} label="In numbers">
      <dl
        style={{
          gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
        }}
      >
        {items.map((item) => {
          const [before, number, after] = splitFigure(item.value);
          return (
            <div key={item.label} className="bn-stat">
              <dt className="bn-stat-l">{item.label}</dt>
              <dd className="bn-stat-n">
                {before}
                <CountUp value={number} />
                {after && <small>{after}</small>}
              </dd>
            </div>
          );
        })}
      </dl>
    </Tile>
  );
}

function Links({ page, preview, span, index }: TileProps) {
  const links = page.links.slice(0, page.has_contact ? 2 : 3);
  return (
    <Tile className="bn-links" span={span} index={index} label="Find me">
      {page.has_contact && (
        <ContactAction page={page} preview={preview} className="bn-lnk">
          <span className="bn-lnk-t">
            Email<span>Show my address</span>
          </span>
          <ArrowUpRight className="bn-lnk-arrow" aria-hidden />
        </ContactAction>
      )}
      {links.map((link) => (
        <a
          key={link.url}
          href={link.url}
          target="_blank"
          rel="me nofollow ugc noopener noreferrer"
          className="bn-lnk"
        >
          <LinkMark url={link.url} />
          <span className="bn-lnk-t">
            {link.label || handle(link.url)}
            <span>{handle(link.url)}</span>
          </span>
          <ArrowUpRight className="bn-lnk-arrow" aria-hidden />
        </a>
      ))}
      {!page.has_contact && !links.length && page.whatsapp_url && (
        <a
          href={page.whatsapp_url}
          target="_blank"
          rel="noopener noreferrer"
          className="bn-lnk"
        >
          <MessageCircle aria-hidden />
          <span className="bn-lnk-t">
            WhatsApp<span>Send a message</span>
          </span>
          <ArrowUpRight className="bn-lnk-arrow" aria-hidden />
        </a>
      )}
    </Tile>
  );
}

export function Hero(props: KitProps) {
  const { page, mode } = props;
  const where = place(page.location);
  const role = currentRole(page);
  const reach =
    page.has_contact || page.links.length > 0 || Boolean(page.whatsapp_url);
  const skills =
    !page.hidden_sections.includes("skills") &&
    page.skills.some((group) => group.names.length);
  const roles =
    !page.hidden_sections.includes("experience") &&
    page.experiences.some((item) => item.start);

  const top = fitRow([
    { key: "intro", span: 2, grow: 2 },
    { key: "face", span: 1, grow: 1 },
    ...(where ? [{ key: "where", span: 1 }] : []),
  ]);
  const middle = fitRow([
    ...(page.currently || role ? [{ key: "now", span: 1, grow: 1 }] : []),
    ...(heroFigures(page).length ? [{ key: "stats", span: 2, grow: 3 }] : []),
    ...(reach ? [{ key: "links", span: 1, grow: 2 }] : []),
  ]);
  const bottom = fitRow([
    ...(skills ? [{ key: "stack", span: 2, grow: 1 }] : []),
    ...(roles ? [{ key: "years", span: 2, grow: 2 }] : []),
  ]);

  return (
    <section aria-label="Introduction" className="bn-hero">
      <div className={`bn-grid ${page.photo_url ? "has-photo" : ""}`}>
        {[...top, ...middle, ...bottom].map((cell, index) => {
          const tall = top.includes(cell);
          const span = { lg: cell.lg, md: cell.md, rows: tall ? 2 : 1 };
          const tile = { ...props, span, index };
          switch (cell.key) {
            case "intro":
              return <Intro key={cell.key} {...tile} />;
            case "face":
              return <Face key={cell.key} {...tile} />;
            case "where":
              return where ? (
                <Where
                  key={cell.key}
                  where={where}
                  mode={mode}
                  span={span}
                  index={index}
                />
              ) : null;
            case "now":
              return <Now key={cell.key} {...tile} />;
            case "stats":
              return <Stats key={cell.key} {...tile} />;
            case "links":
              return <Links key={cell.key} {...tile} />;
            case "stack":
              return (
                <Stack key={cell.key} page={page} span={span} index={index} />
              );
            default:
              return (
                <Gantt key={cell.key} page={page} span={span} index={index} />
              );
          }
        })}
      </div>
    </section>
  );
}
