/** The rest of the story in tiles: about, what I do, recognition, what people say, contact. */
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  Compass,
  Gauge,
  Layers,
  MessageCircle,
  Quote,
  Sparkles,
  Trophy,
  Workflow,
} from "lucide-react";
import { host, initials, yearRange } from "../../format";
import { CountUp } from "../../motion";
import { ContactAction, CvAction } from "../../parts/actions";
import { ContactForm } from "../../portfolio/ContactForm";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import { moreHighlights, pack, splitFigure } from "./layout";
import {
  ghost,
  Label,
  LinkMark,
  primary,
  Section,
  SectionHead,
  Tile,
} from "./shared";

/** How well, as a share of a bar, from the words people use. Unknown words get no bar. */
const FLUENCY: Record<string, number> = {
  native: 100,
  bilingual: 100,
  fluent: 88,
  professional: 72,
  advanced: 72,
  conversational: 52,
  intermediate: 52,
  basic: 28,
  beginner: 28,
  elementary: 28,
};

function fluency(proficiency: string | null): number | null {
  const word = proficiency?.toLowerCase() ?? "";
  const key = Object.keys(FLUENCY).find((name) => word.includes(name));
  return key ? (FLUENCY[key] ?? null) : null;
}

export function About({ page, teaser }: KitProps & { teaser?: boolean }) {
  const [lede, ...body] = page.about.length ? page.about : [page.summary ?? ""];
  const smalls = teaser
    ? []
    : [
        page.education.length && !page.hidden_sections.includes("education")
          ? "edu"
          : null,
        page.languages.length && !page.hidden_sections.includes("languages")
          ? "lang"
          : null,
        page.interests.length ? "play" : null,
      ].filter((key): key is string => key !== null);
  const aboutSpan = smalls.length === 0 ? 4 : smalls.length === 1 ? 3 : 2;
  const aboutRows = smalls.length >= 2 ? 2 : 1;
  const small = (position: number) => ({
    lg: smalls.length === 2 ? 2 : smalls.length === 3 && position === 2 ? 2 : 1,
    md: smalls.length === 3 && position === 2 ? 2 : 1,
  });
  return (
    <Section label="About">
      <SectionHead eyebrow="about" title="A little about me" />
      <div className="bn-grid bn-auto">
        <Tile
          className="bn-about"
          span={{ lg: aboutSpan, md: 2, rows: aboutRows }}
        >
          <Label>{page.currently ? "about" : "in short"}</Label>
          {lede && <p className="bn-lede">{lede}</p>}
          {body.map((paragraph) => (
            <p key={paragraph} className="bn-body">
              {paragraph}
            </p>
          ))}
          {teaser && (
            <PortfolioLink
              to={{ page: "about" }}
              className="bn-more bn-about-more"
            >
              More about me <ArrowRight aria-hidden />
            </PortfolioLink>
          )}
        </Tile>
        {smalls.map((key, position) => {
          const span = small(position);
          if (key === "edu")
            return (
              <Tile
                key={key}
                className="bn-mini"
                span={span}
                index={position + 1}
                label="Education"
              >
                <Label>studied</Label>
                <ul className="bn-mini-list">
                  {page.education.slice(0, 2).map((item) => (
                    <li key={`${item.institution}-${item.end_year}`}>
                      <h3>
                        {[item.qualification, item.field]
                          .filter(Boolean)
                          .join(", ") || item.institution}
                      </h3>
                      <p>
                        {[
                          item.qualification || item.field
                            ? item.institution
                            : null,
                          yearRange(item.start_year, item.end_year),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {item.grade && (
                        <p className="bn-accent-text">{item.grade}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </Tile>
            );
          if (key === "lang")
            return (
              <Tile
                key={key}
                className="bn-mini"
                span={span}
                index={position + 1}
                label="Languages"
              >
                <Label>languages</Label>
                <ul className="bn-langs">
                  {page.languages.map((language) => {
                    const level = fluency(language.proficiency);
                    return (
                      <li key={language.name}>
                        {language.name}
                        {language.proficiency && (
                          <span>{language.proficiency}</span>
                        )}
                        {level !== null && (
                          <i className="bn-meter" aria-hidden>
                            <i style={{ width: `${level}%` }} />
                          </i>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Tile>
            );
          return (
            <Tile
              key={key}
              className="bn-mini"
              span={span}
              index={position + 1}
              label="Outside work"
            >
              <Label>outside work</Label>
              <ul className="bn-pills">
                {page.interests.map((interest) => (
                  <li key={interest} className="bn-pill">
                    {interest}
                  </li>
                ))}
              </ul>
            </Tile>
          );
        })}
      </div>
    </Section>
  );
}

const ICONS = [Sparkles, Boxes, Gauge, Workflow, Layers, Compass];

export function Expertise({ page }: KitProps) {
  const count = page.expertise.length;
  const columns = count === 1 ? 1 : count === 2 || count === 4 ? 2 : 3;
  return (
    <Section label="What I do">
      <SectionHead eyebrow="what I do" title="Where I'm strongest" />
      <ul
        className="bn-cols"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {page.expertise.map((item, index) => {
          const Icon = ICONS[index % ICONS.length] ?? Sparkles;
          return (
            <li key={item.title}>
              <Tile className="bn-skill" index={index}>
                <span className="bn-skill-ic" aria-hidden>
                  <Icon />
                </span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
                {item.tools && item.tools.length > 0 && (
                  <ul className="bn-tools">
                    {item.tools.map((tool) => (
                      <li key={tool} className="bn-tool">
                        {tool}
                      </li>
                    ))}
                  </ul>
                )}
              </Tile>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function Achievements({ page }: KitProps) {
  const numbers = moreHighlights(page);
  const certificates = page.hidden_sections.includes("certifications")
    ? []
    : page.certifications;
  const cells = [
    ...numbers.map((item) => ({ key: `n:${item.label}`, span: 1, grow: 1 })),
    ...page.awards.map((item) => ({
      key: `a:${item.title}`,
      span: 2,
      grow: 3,
    })),
    ...certificates.map((item) => ({
      key: `c:${item.name}`,
      span: 1,
      grow: 2,
    })),
  ];
  if (!cells.length) return null;
  return (
    <Section label="Achievements">
      <SectionHead eyebrow="recognition" title="What I've achieved" />
      <div className="bn-grid bn-auto">
        {pack(cells).map((cell, index) => {
          const span = { lg: cell.lg, md: cell.md };
          const [kind, ...rest] = cell.key.split(":");
          const name = rest.join(":");
          const figure = numbers.find((item) => item.label === name);
          const award = page.awards.find((item) => item.title === name);
          const certificate = certificates.find((item) => item.name === name);
          if (kind === "n" && figure) {
            const [before, number, after] = splitFigure(figure.value);
            return (
              <Tile
                key={cell.key}
                className="bn-figure"
                span={span}
                index={index}
              >
                <p className="bn-stat-n">
                  {before}
                  <CountUp value={number} />
                  {after && <small>{after}</small>}
                </p>
                <p className="bn-stat-l">{figure.label}</p>
              </Tile>
            );
          }
          if (kind === "a" && award)
            return (
              <Tile
                key={cell.key}
                className="bn-award"
                span={span}
                index={index}
              >
                <span className="bn-award-ic" aria-hidden>
                  <Trophy />
                </span>
                <div>
                  <h3>{award.title}</h3>
                  <p className="bn-dim">
                    {[award.issuer, award.year].filter(Boolean).join(" · ")}
                  </p>
                  {award.detail && (
                    <p className="bn-award-detail">{award.detail}</p>
                  )}
                </div>
              </Tile>
            );
          if (!certificate) return null;
          return (
            <Tile key={cell.key} className="bn-cert" span={span} index={index}>
              <span className="bn-skill-ic" aria-hidden>
                <BadgeCheck />
              </span>
              <div>
                <h3>
                  {certificate.url ? (
                    <a
                      href={certificate.url}
                      target="_blank"
                      rel="nofollow ugc noopener noreferrer"
                      className="bn-stretch"
                    >
                      {certificate.name}
                    </a>
                  ) : (
                    certificate.name
                  )}
                </h3>
                <p className="bn-dim">
                  {[certificate.issuer, certificate.year]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </Tile>
          );
        })}
      </div>
    </Section>
  );
}

export function Testimonials({ page }: KitProps) {
  const odd = page.testimonials.length % 2 === 1;
  return (
    <Section label="Testimonials">
      <SectionHead eyebrow="kind words" title="What people say" />
      <ul className="bn-quotes">
        {page.testimonials.map((item, index) => (
          <li
            key={`${item.name}-${index}`}
            className={odd && index === 0 ? "is-wide" : ""}
          >
            <Tile className="bn-quote" index={index}>
              <figure>
                <Quote className="bn-q-mark" aria-hidden />
                <blockquote>{item.quote}</blockquote>
                <figcaption className="bn-q-who">
                  <span className="bn-q-av" aria-hidden>
                    {initials(item.name)}
                  </span>
                  <span>
                    <b>{item.name}</b>
                    {[item.role, item.relationship]
                      .filter(Boolean)
                      .map((line) => (
                        <span key={line}>{line}</span>
                      ))}
                  </span>
                </figcaption>
              </figure>
            </Tile>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function Contact({ page, preview }: KitProps) {
  const first = page.name.split(/\s+/)[0] ?? page.name;
  return (
    <Section label="Contact">
      <div className="bn-grid bn-auto">
        <Tile className="bn-cta" span={{ lg: 4, md: 2 }}>
          <span className="bn-bgfx" aria-hidden />
          <div>
            <Label live={page.availability !== "not_looking"}>
              {page.availability === "not_looking"
                ? "say hello"
                : "open to talk"}
            </Label>
            <h2 className="bn-cta-h">
              Have a role or a project in mind? <span>Let's talk.</span>
            </h2>
            {page.availability_note && page.availability !== "not_looking" && (
              <p className="bn-cta-note">{page.availability_note}</p>
            )}
          </div>
          <div className="bn-cta-side">
            <div className="bn-cta-row">
              <ContactAction page={page} preview={preview} className={primary}>
                Email {first}
              </ContactAction>
              {page.whatsapp_url && (
                <a
                  href={page.whatsapp_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={ghost}
                >
                  <MessageCircle aria-hidden /> WhatsApp
                </a>
              )}
              <CvAction page={page} preview={preview} className={ghost}>
                Download CV
              </CvAction>
            </div>
            {page.links.length > 0 && (
              <ul className="bn-cta-links">
                {page.links.map((link) => (
                  <li key={link.url}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="me nofollow ugc noopener noreferrer"
                    >
                      <LinkMark url={link.url} />
                      {link.label || host(link.url)}
                      <ArrowUpRight aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Tile>
        {page.contact_form && (
          <Tile
            className="bn-form"
            span={{ lg: 4, md: 2 }}
            index={1}
            label="Send a message"
          >
            <h3>Send {first} a message</h3>
            <ContactForm
              page={page}
              preview={preview}
              styles={{
                label: "bn-f-label",
                input: "bn-input",
                textarea: "bn-input bn-textarea",
                chip: "bn-f-chip",
                chipOn: "bn-f-chip is-on",
                submit: primary,
                note: "bn-f-note",
                success: "bn-f-done",
              }}
            />
          </Tile>
        )}
      </div>
    </Section>
  );
}
