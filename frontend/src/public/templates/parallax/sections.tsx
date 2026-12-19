/** About, Expertise, Achievements and Testimonials: the quieter scenes between the big ones. */
import { shows } from "../../format";
import { CountUp } from "../../motion";
import { quickFacts, visible } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import type { PublicPage } from "../../types";
import { pad } from "./lib";
import { LitWords, Marquee, SectionHead } from "./shared";

function skillNames(page: PublicPage): string[] {
  if (!shows(page, "skills")) return [];
  return [...new Set(page.skills.flatMap((group) => group.names))];
}

export function About({ page, teaser }: KitProps & { teaser?: boolean }) {
  const paragraphs = page.about.length ? page.about : [page.summary ?? ""];
  const [lead = "", ...rest] = paragraphs.filter((text) => text.trim());
  const facts = quickFacts(page);
  const skills = visible(page, "expertise") ? [] : skillNames(page);
  const more =
    !teaser &&
    (rest.length > 0 ||
      facts.length > 0 ||
      Boolean(page.currently) ||
      page.interests.length > 0 ||
      skills.length > 0);
  return (
    <section className="plx-about" aria-labelledby="plx-about-title">
      <div className="plx-wrap">
        <h2 id="plx-about-title" className="plx-label plx-dot-label">
          About
        </h2>
        {lead && <LitWords text={lead} className="plx-statement" />}
        {more && (
          <div className="plx-about-grid">
            <div className="plx-about-copy">
              {rest.map((text) => (
                <p key={text}>{text}</p>
              ))}
              {page.currently && (
                <p className="plx-now">
                  <span className="plx-label">Now</span> {page.currently}
                </p>
              )}
            </div>
            {facts.length > 0 && (
              <dl className="plx-facts">
                {facts.map((fact) => (
                  <div key={fact.label}>
                    <dt className="plx-label">{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {(page.interests.length > 0 || skills.length > 0) && (
              <div className="plx-about-tags">
                {skills.length > 0 && (
                  <>
                    <h3 className="plx-label">Toolbox</h3>
                    <ul className="plx-tags">
                      {skills.map((name) => (
                        <li key={name}>{name}</li>
                      ))}
                    </ul>
                  </>
                )}
                {page.interests.length > 0 && (
                  <>
                    <h3 className="plx-label">Away from work</h3>
                    <ul className="plx-tags">
                      {page.interests.map((name) => (
                        <li key={name}>{name}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
          </div>
        )}
        {teaser && (
          <PortfolioLink to={{ page: "about" }} className="plx-pill plx-all">
            More about me <span aria-hidden>→</span>
          </PortfolioLink>
        )}
      </div>
    </section>
  );
}

export function Expertise({ page }: KitProps) {
  const titles = page.expertise.map((area) => area.title);
  const skills = skillNames(page);
  return (
    <section className="plx-skills" aria-labelledby="plx-skills-title">
      <div className="plx-wrap plx-skills-head">
        <h2 id="plx-skills-title" className="plx-label plx-dot-label">
          What I do
        </h2>
        <p>
          {page.expertise.length}{" "}
          {page.expertise.length === 1 ? "area" : "areas"}
          {skills.length > 0 && ` · ${skills.length} skills`}
        </p>
      </div>
      <div className="plx-band" data-plx-band>
        <Marquee items={titles} className="plx-band-sans" />
        <Marquee items={skills} className="plx-band-serif" reverse />
      </div>
      <div className="plx-wrap">
        <ol className="plx-areas">
          {page.expertise.map((area, index) => (
            <li key={area.title}>
              <span className="plx-area-n">{pad(index + 1)}</span>
              <h3>{area.title}</h3>
              {area.description && <p>{area.description}</p>}
              {(area.tools ?? []).length > 0 && (
                <ul className="plx-tags" aria-label="Tools">
                  {(area.tools ?? []).map((tool) => (
                    <li key={tool}>{tool}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Achievements({ page }: KitProps) {
  const figures = shows(page, "highlights") ? page.highlights : [];
  const certificates = shows(page, "certifications") ? page.certifications : [];
  return (
    <section className="plx-wins" aria-labelledby="plx-wins-title">
      <div className="plx-wrap">
        <SectionHead
          id="plx-wins-title"
          label="On the record"
          title="Achievements"
        />
        {figures.length > 0 && (
          <ul className="plx-figs">
            {figures.map((figure) => (
              <li key={`${figure.value}-${figure.label}`}>
                <CountUp value={figure.value} className="plx-fig" />
                <span className="plx-fig-label">{figure.label}</span>
              </li>
            ))}
          </ul>
        )}
        {page.awards.length + certificates.length > 0 && (
          <ul className="plx-rows">
            {page.awards.map((award) => (
              <li key={`${award.title}-${award.year ?? ""}`}>
                <span className="plx-row-year">{award.year ?? "Award"}</span>
                <span className="plx-row-title">{award.title}</span>
                <span className="plx-row-meta">
                  {[award.issuer, award.detail].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
            {certificates.map((item) => (
              <li key={`${item.name}-${item.year ?? ""}`}>
                <span className="plx-row-year">{item.year ?? "Cert."}</span>
                <span className="plx-row-title">
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="nofollow ugc noopener noreferrer"
                    >
                      {item.name}
                    </a>
                  ) : (
                    item.name
                  )}
                </span>
                <span className="plx-row-meta">{item.issuer}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function Testimonials({ page }: KitProps) {
  const [lead, ...rest] = page.testimonials;
  if (!lead) return null;
  const cite = (item: typeof lead) =>
    [item.role, item.relationship].filter(Boolean).join(" · ");
  return (
    <section className="plx-quotes" aria-labelledby="plx-quotes-title">
      <div className="plx-wrap">
        <h2 id="plx-quotes-title" className="plx-label plx-dot-label">
          Kind words
        </h2>
        <figure className="plx-quote-lead">
          <blockquote>
            <LitWords text={`“${lead.quote}”`} className="plx-quote-text" />
          </blockquote>
          <figcaption>
            <strong>{lead.name}</strong>
            {cite(lead) && <span>{cite(lead)}</span>}
          </figcaption>
        </figure>
        {rest.length > 0 && (
          <ul className="plx-quote-grid">
            {rest.map((item) => (
              <li key={`${item.name}-${item.quote.slice(0, 12)}`}>
                <figure>
                  <blockquote>
                    <p>“{item.quote}”</p>
                  </blockquote>
                  <figcaption>
                    <strong>{item.name}</strong>
                    {cite(item) && <span>{cite(item)}</span>}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
