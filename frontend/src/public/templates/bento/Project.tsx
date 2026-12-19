/** A project as a case study, told in tiles: the shot, the problem, the approach, the result. */
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { host } from "../../format";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import type { PageProject } from "../../types";
import { Label, Tile, WithFigures, type Span } from "./shared";
import { Shot } from "./work";

function Block({
  label,
  span,
  index,
  className = "",
  children,
}: {
  label: string;
  span: Span;
  index: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tile className={`bn-block ${className}`} span={span} index={index}>
      <h2 className="bn-block-h">
        <Label>{label}</Label>
      </h2>
      {children}
    </Tile>
  );
}

export function Project({
  project,
  next,
}: KitProps & { project: PageProject; next: PageProject | null }) {
  const study = project.case;
  const facts = [
    { label: "role", value: study?.role ?? project.role },
    { label: "when", value: study?.timeline },
    { label: "team", value: study?.team },
  ].filter((item): item is { label: string; value: string } =>
    Boolean(item.value),
  );
  const result = study?.outcome;
  const halves = [
    study?.problem ? "problem" : null,
    result ? "result" : null,
  ].filter(Boolean);
  const half = {
    lg: halves.length === 2 ? 2 : 4,
    md: halves.length === 2 ? 1 : 2,
  };
  let index = 2;
  return (
    <article aria-label={project.name} className="bn-project">
      <PortfolioLink to={{ page: "work" }} className="bn-back">
        <ArrowLeft aria-hidden /> All work
      </PortfolioLink>
      <div className="bn-grid bn-auto">
        <Tile className="bn-p-head" span={{ lg: 4, md: 2 }}>
          <span className="bn-bgfx" aria-hidden />
          {project.featured && <span className="bn-tag">Featured</span>}
          <h1 className="bn-p-title" data-fit>
            {project.name}
          </h1>
          {(study?.overview ?? project.summary) && (
            <p className="bn-p-sum">{study?.overview ?? project.summary}</p>
          )}
          {(facts.length > 0 || project.url) && (
            <dl className="bn-p-facts">
              {facts.map((item) => (
                <div key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
              {project.url && (
                <div>
                  <dt>link</dt>
                  <dd>
                    <a
                      href={project.url}
                      target="_blank"
                      rel="nofollow ugc noopener noreferrer"
                    >
                      {host(project.url)} <ArrowUpRight aria-hidden />
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          )}
        </Tile>
        {project.image_url && (
          <Tile className="bn-p-shot" span={{ lg: 4, md: 2 }} index={1}>
            <Shot project={project} eager />
          </Tile>
        )}
        {study?.problem && (
          <Block label="the problem" span={half} index={index++}>
            <p className="bn-block-text">{study.problem}</p>
          </Block>
        )}
        {result && (
          <Block
            label="the result"
            span={half}
            index={index++}
            className="is-result"
          >
            <p className="bn-block-text">
              <WithFigures text={result} />
            </p>
          </Block>
        )}
        {study && study.approach.length > 0 && (
          <Block label="the approach" span={{ lg: 4, md: 2 }} index={index++}>
            <ol className="bn-steps is-light">
              {study.approach.map((step, number) => (
                <li key={step}>
                  <span>{String(number + 1).padStart(2, "0")}</span>
                  {step}
                </li>
              ))}
            </ol>
          </Block>
        )}
        {!result && project.bullets.length > 0 && (
          <Block
            label="what came of it"
            span={{ lg: 4, md: 2 }}
            index={index++}
          >
            <ul className="bn-xp-list">
              {project.bullets.map((bullet) => (
                <li key={bullet}>
                  <WithFigures text={bullet} />
                </li>
              ))}
            </ul>
          </Block>
        )}
        {study?.lessons && (
          <Block
            label="what I learned"
            span={{
              lg: study.tools.length ? 2 : 4,
              md: study.tools.length ? 1 : 2,
            }}
            index={index++}
          >
            <p className="bn-block-text">{study.lessons}</p>
          </Block>
        )}
        {study && study.tools.length > 0 && (
          <Block
            label="built with"
            span={{ lg: study.lessons ? 2 : 4, md: study.lessons ? 1 : 2 }}
            index={index++}
          >
            <ul className="bn-tools">
              {study.tools.map((tool) => (
                <li key={tool} className="bn-tool">
                  {tool}
                </li>
              ))}
            </ul>
          </Block>
        )}
        {study?.gallery.map((image, number) => (
          <Tile
            key={image.url}
            className="bn-p-shot"
            span={{
              lg: study.gallery.length === 1 ? 4 : 2,
              md: study.gallery.length === 1 ? 2 : 1,
            }}
            index={index++}
          >
            <span className="bn-shot">
              <img
                src={image.url}
                alt={`${project.name}, picture ${number + 1}`}
                width={image.width}
                height={image.height}
                loading="lazy"
              />
            </span>
          </Tile>
        ))}
        {next && (
          <Tile className="bn-next" span={{ lg: 4, md: 2 }} index={index++}>
            <Label>next project</Label>
            <PortfolioLink
              to={{ page: "project", path: next.path }}
              className="bn-next-link bn-stretch"
            >
              {next.name} <ArrowRight aria-hidden />
            </PortfolioLink>
          </Tile>
        )}
      </div>
    </article>
  );
}
