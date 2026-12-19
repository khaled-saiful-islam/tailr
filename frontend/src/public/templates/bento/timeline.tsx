/** Time and tools: the stack marquee, the years as lanes, and the full experience list. */
import { dateRange, SKILL_LABEL } from "../../format";
import type { KitProps } from "../../portfolio/PortfolioSite";
import type { PageExperience, PublicPage } from "../../types";
import { tenure } from "./layout";
import {
  Label,
  Section,
  SectionHead,
  Tile,
  WithFigures,
  type Span,
} from "./shared";

interface Placed {
  page: PublicPage;
  span: Span;
  index: number;
}

/** Up to two rows of skills: what they build with, then what they know. */
function skillRows(page: PublicPage): string[][] {
  const names = (categories: string[]) =>
    page.skills
      .filter((group) => categories.includes(group.category))
      .flatMap((group) => group.names);
  const first = names(["technical", "tool"]);
  const second = names(["domain", "soft"]);
  if (second.length || first.length < 10)
    return [first, second].filter((row) => row.length);
  const half = Math.ceil(first.length / 2);
  return [first.slice(0, half), first.slice(half)];
}

function Chips({
  names,
  hidden = false,
}: {
  names: string[];
  hidden?: boolean;
}) {
  return (
    <ul className="bn-mq-set" aria-hidden={hidden || undefined}>
      {names.map((name) => (
        <li key={name} className="bn-chip">
          {name}
        </li>
      ))}
    </ul>
  );
}

export function Stack({ page, span, index }: Placed) {
  const rows = skillRows(page);
  const total = rows.reduce((sum, row) => sum + row.length, 0);
  const moving = total >= 7;
  const lead = page.skills[0];
  return (
    <Tile className="bn-stack" span={span} index={index} label="Skills">
      <div className="bn-tile-head">
        <Label>stack</Label>
        <span className="bn-label">
          {lead && rows.length === 1
            ? SKILL_LABEL[lead.category]?.toLowerCase()
            : `${total} skills`}
        </span>
      </div>
      <div className={moving ? "bn-marquee" : "bn-still"}>
        {rows.map((row, line) => (
          <div key={line} className={`bn-mq-row ${line % 2 ? "is-rev" : ""}`}>
            <Chips names={row} />
            {moving && <Chips names={row} hidden />}
          </div>
        ))}
      </div>
    </Tile>
  );
}

function when(value: string | null): number | null {
  const [year, month] = (value ?? "").split("-").map(Number);
  return year ? year + ((month || 1) - 1) / 12 : null;
}

const LANES = 4;

/** Roles as bars on a line of years; the current one in green. */
export function Gantt({ page, span, index }: Placed) {
  const now = new Date();
  const today = now.getFullYear() + now.getMonth() / 12;
  const roles = page.experiences
    .map((role) => ({ role, from: when(role.start) }))
    .filter(
      (item): item is { role: PageExperience; from: number } =>
        item.from !== null,
    )
    .sort((a, b) => b.from - a.from)
    .slice(0, LANES)
    .reverse();
  if (!roles.length) return null;
  const start = Math.floor(Math.min(...roles.map((item) => item.from)));
  const end = Math.max(today, start + 1);
  const at = (value: number) => ((value - start) / (end - start)) * 100;
  const years = Array.from(
    { length: Math.floor(end) - start + 1 },
    (_, i) => start + i,
  );
  const step = years.length > 9 ? 2 : 1;
  const ticks = years.filter((_, i) => i % step === 0);
  return (
    <Tile
      className="bn-years"
      span={span}
      index={index}
      label="Experience over time"
    >
      <div className="bn-tile-head">
        <Label>experience</Label>
        <span className="bn-label">{start} → now</span>
      </div>
      <ul className="bn-lanes">
        {roles.map(({ role, from }, lane) => {
          const to = role.current ? end : (when(role.end) ?? from + 0.5);
          const left = at(from);
          const width = Math.max(2.5, at(Math.min(to, end)) - left);
          const outside = width < 22 && left + width < 64;
          const name = (
            <>
              {role.company}
              <span className="bn-dim">{role.title}</span>
            </>
          );
          return (
            <li key={`${role.company}-${role.start}`} className="bn-lane">
              <span
                className={`bn-bar ${role.current ? "is-now" : ""}`}
                style={{
                  left: `${left}%`,
                  width: `${width}%`,
                  transitionDelay: `${lane * 120}ms`,
                }}
              >
                {!outside && name}
              </span>
              {outside && (
                <span
                  className="bn-bar-out"
                  style={{ left: `calc(${left + width}% + 10px)` }}
                >
                  {name}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="bn-axis" aria-hidden>
        {ticks.map((year) => (
          <span key={year}>&rsquo;{String(year).slice(2)}</span>
        ))}
        <span>now</span>
      </p>
    </Tile>
  );
}

/** Every role, newest first: dates on the left, what they did on the right. */
export function Timeline({ page }: KitProps) {
  return (
    <Section label="Experience">
      <SectionHead
        eyebrow="experience"
        title="Where I've worked"
        aside={
          page.experiences.length > 1
            ? `${page.experiences.length} roles`
            : undefined
        }
      />
      <Tile className="bn-xp">
        <ol>
          {page.experiences.map((role) => (
            <li
              key={`${role.company}-${role.start}-${role.title}`}
              className="bn-xp-row"
            >
              <div className="bn-xp-when">
                <b>{dateRange(role.start, role.end, role.current)}</b>
                {role.current ? tenure(role.start, new Date()) : role.location}
                {role.current && (
                  <span className="bn-xp-now">
                    <span className="bn-pulse" aria-hidden /> Current
                  </span>
                )}
              </div>
              <div className="bn-xp-main">
                <h3>
                  {role.title} <span>· {role.company}</span>
                </h3>
                {role.summary && <p className="bn-xp-sum">{role.summary}</p>}
                {role.bullets.length > 0 && (
                  <ul className="bn-xp-list">
                    {role.bullets.map((bullet) => (
                      <li key={bullet}>
                        <WithFigures text={bullet} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Tile>
    </Section>
  );
}
