/** about.md, expertise.md, achievements.yml and reviews.md. */
import { ArrowRight, Check } from "lucide-react";
import { Fragment } from "react";
import { initials, shows } from "../../format";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import type { PublicPage } from "../../types";
import { Blank, Heading, Nums, Pane, Tok } from "./shared";
import { YamlList } from "./yaml";

function firstName(page: PublicPage): string {
  return page.name.split(/\s+/)[0] ?? page.name;
}

export function About({ page, teaser }: KitProps & { teaser?: boolean }) {
  const paragraphs = page.about.length
    ? page.about
    : page.summary
      ? [page.summary]
      : [];
  const shown = teaser ? paragraphs.slice(0, 1) : paragraphs;
  return (
    <Pane
      id="tm-about"
      file="about.md"
      human="About"
      icon="md"
      lang="Markdown"
      label="tm-about-h"
    >
      <div className="tm-code">
        <Heading id="tm-about-h" mark="#">
          About
        </Heading>
        {shown.map((text, index) => (
          <Fragment key={index}>
            <Blank />
            <p className="tm-ln tm-prose">
              <Nums text={text} />
            </p>
          </Fragment>
        ))}
        {!teaser && page.currently && (
          <>
            <Blank />
            <p className="tm-ln tm-prose tm-callout">
              <Tok className="tm-mk">&gt; </Tok>
              <span className="tm-callout-body">
                <span className="tm-callout-k">Currently</span>
                <span>
                  <Nums text={page.currently} />
                </span>
              </span>
            </p>
          </>
        )}
        {!teaser && page.interests.length > 0 && (
          <>
            <Blank />
            <p className="tm-ln tm-prose tm-small">
              <Tok className="tm-mk">- </Tok>
              Off the clock:{" "}
              {page.interests.map((interest, index) => (
                <Fragment key={interest}>
                  {index > 0 && <span className="tm-pu"> · </span>}
                  <Tok className="tm-mk">`</Tok>
                  {interest}
                  <Tok className="tm-mk">`</Tok>
                </Fragment>
              ))}
            </p>
          </>
        )}
        {teaser && (
          <>
            <Blank />
            <p className="tm-ln">
              <PortfolioLink to={{ page: "about" }} className="tm-more">
                <Tok className="tm-mk">[</Tok>
                More about {firstName(page)}
                <Tok className="tm-mk">](./about.md)</Tok>
                <ArrowRight aria-hidden />
              </PortfolioLink>
            </p>
          </>
        )}
      </div>
    </Pane>
  );
}

export function Expertise({ page }: KitProps) {
  return (
    <Pane
      id="tm-expertise"
      file="expertise.md"
      human="What I do"
      icon="md"
      lang="Markdown"
      label="tm-expertise-h"
      meta={
        <>
          <span>Markdown</span>
          <span>
            {page.expertise.length}{" "}
            {page.expertise.length === 1 ? "area" : "areas"}
          </span>
        </>
      }
    >
      <div className="tm-code">
        <Heading id="tm-expertise-h" mark="##">
          What I do
        </Heading>
        <Blank />
        <div className="tm-ln tm-ex-ln">
          <ul className="tm-expertise">
            {page.expertise.map((item) => (
              <li className="tm-ex" key={item.title}>
                <h3>
                  <Tok className="tm-mk">### </Tok>
                  {item.title}
                </h3>
                <p>{item.description}</p>
                {item.tools && item.tools.length > 0 && (
                  <ul className="tm-ex-tools" aria-label="Tools">
                    {item.tools.map((tool) => (
                      <li key={tool}>
                        <code className="tm-ic-code">{tool}</code>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Pane>
  );
}

/** Certifications and awards; the chosen numbers already sit in the hero. */
export function Achievements({ page }: KitProps) {
  const certs = shows(page, "certifications") ? page.certifications : [];
  const awards = page.awards;
  if (!certs.length && !awards.length) return null;
  const title =
    certs.length && awards.length
      ? "Certifications & awards"
      : certs.length
        ? "Certifications"
        : "Awards";
  return (
    <Pane
      id="tm-achievements"
      file="achievements.yml"
      human={awards.length ? "Awards" : "Certifications"}
      icon="yml"
      lang="YAML"
      label="tm-achievements-h"
    >
      <div className="tm-code">
        <Heading id="tm-achievements-h" mark="#">
          {title}
        </Heading>
        <YamlList
          label="certifications"
          items={certs.map((cert) => ({
            key: "name",
            title: cert.name,
            rows: [
              ["issuer", cert.issuer],
              ["year", cert.year],
            ],
          }))}
        />
        <YamlList
          label="awards"
          items={awards.map((award) => ({
            key: "name",
            title: award.title,
            rows: [
              ["issuer", [award.issuer, award.year].filter(Boolean).join(", ")],
              ["for", award.detail],
            ],
          }))}
        />
      </div>
    </Pane>
  );
}

const FACES = ["n", "p", "s", "t"];

export function Testimonials({ page }: KitProps) {
  const count = page.testimonials.length;
  return (
    <Pane
      id="tm-reviews"
      file="reviews.md"
      human="Reviews"
      icon="md"
      lang="Markdown"
      label="tm-reviews-h"
      meta={
        <span className="tm-ok">
          ✓ {count} {count === 1 ? "approval" : "approvals"}
        </span>
      }
    >
      <div className="tm-code">
        <Heading id="tm-reviews-h" mark="#">
          What colleagues say
        </Heading>
        <p className="tm-ln tm-sub tm-code-only" aria-hidden>
          {`<!-- ${count} ${count === 1 ? "person" : "people"} who worked with ${firstName(page)} approved these changes -->`}
        </p>
        <div className="tm-reviews">
          {page.testimonials.map((item, index) => (
            <figure className="tm-review" key={`${item.name}-${index}`}>
              <div className="tm-review-h">
                <span
                  className="tm-av"
                  style={{
                    background: `var(--tm-${FACES[index % FACES.length]})`,
                  }}
                  aria-hidden
                >
                  {initials(item.name)}
                </span>
                <span>
                  <b>{item.name}</b>
                  <span className="tm-code-only"> reviewed</span>
                </span>
                <span className="tm-approved tm-code-only" aria-hidden>
                  <Check />
                  Approved
                </span>
              </div>
              <blockquote>“{item.quote}”</blockquote>
              {(item.role || item.relationship) && (
                <figcaption>
                  {item.role && <b>{item.role}</b>}
                  {item.role && item.relationship && " · "}
                  {item.relationship}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      </div>
    </Pane>
  );
}
