/**
 * Work: the first few projects as cards that pin and stack, each sinking back as
 * the next slides over it; any others in a plain index below. A card shows the
 * project's own image on a coloured mat, or, with no image, a card set from the
 * project's own words. Nothing is invented.
 */
import type { CSSProperties } from "react";
import { outcome, projectYear } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import type { PageProject } from "../../types";
import { coverWords, pad, STACKED } from "./lib";
import { SectionHead } from "./shared";

export function Shot({
  project,
  large = false,
}: {
  project: PageProject;
  large?: boolean;
}) {
  if (project.image_url) {
    return (
      <figure className={`plx-shot ${large ? "plx-shot-lg" : ""}`}>
        <div className="plx-shot-in" data-plx="cover">
          <img
            src={project.image_url}
            alt={project.name}
            width={project.image_width ?? undefined}
            height={project.image_height ?? undefined}
            loading="lazy"
            decoding="async"
          />
        </div>
      </figure>
    );
  }
  return (
    <div
      className={`plx-shot plx-shot-type ${large ? "plx-shot-lg" : ""}`}
      aria-hidden
    >
      <span className="plx-shot-initial">{project.name.trim()[0]}</span>
      <p className="plx-shot-words">{coverWords(project)}</p>
      <p className="plx-shot-name">{project.name}</p>
    </div>
  );
}

function Card({
  project,
  index,
  total,
}: {
  project: PageProject;
  index: number;
  total: number;
}) {
  const year = projectYear(project);
  const text = outcome(project);
  const tools = project.case?.tools.slice(0, 4) ?? [];
  return (
    <li
      data-plx-pin
      className={`plx-card plx-c${(index % 3) + 1}`}
      style={{ "--i": index } as CSSProperties}
    >
      <article>
        <div className="plx-card-body">
          <p className="plx-card-meta">
            <span>
              {pad(index + 1)} / {pad(total)}
            </span>
            {project.role && <span>{project.role}</span>}
            {year && <span>{year}</span>}
          </p>
          <h3 className="plx-card-title" data-fit>
            <PortfolioLink
              to={{ page: "project", path: project.path }}
              className="plx-card-link"
            >
              {project.name}
            </PortfolioLink>
          </h3>
          {text && <p className="plx-card-text">{text}</p>}
          {tools.length > 0 && (
            <ul className="plx-tags" aria-label="Tools">
              {tools.map((tool) => (
                <li key={tool}>{tool}</li>
              ))}
            </ul>
          )}
          <span className="plx-card-cta" aria-hidden>
            View project <span>→</span>
          </span>
        </div>
        <Shot project={project} />
      </article>
    </li>
  );
}

function Index({
  projects,
  offset,
}: {
  projects: PageProject[];
  offset: number;
}) {
  return (
    <div className="plx-index">
      <h3 className="plx-label">More work</h3>
      <ul>
        {projects.map((project, index) => (
          <li key={project.id}>
            <PortfolioLink
              to={{ page: "project", path: project.path }}
              className="plx-index-row"
            >
              <span className="plx-index-n">{pad(offset + index + 1)}</span>
              <span className="plx-index-name">{project.name}</span>
              <span className="plx-index-role">{project.role}</span>
              <span className="plx-index-year">
                {projectYear(project) ?? ""}
              </span>
              <span className="plx-index-arrow" aria-hidden>
                →
              </span>
            </PortfolioLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Work({ page, limit }: KitProps & { limit?: number }) {
  const projects = limit ? page.projects.slice(0, limit) : page.projects;
  const cards = projects.slice(0, STACKED);
  const rest = projects.slice(STACKED);
  const more = limit ? page.projects.length - projects.length : 0;
  return (
    <section className="plx-work" aria-labelledby="plx-work-title">
      <div className="plx-wrap">
        <SectionHead
          id="plx-work-title"
          label="Selected work"
          title={
            <>
              Work<sup className="plx-count">{pad(page.projects.length)}</sup>
            </>
          }
        />
        <ol className="plx-stack" data-plx-stack>
          {cards.map((project, index) => (
            <Card
              key={project.id}
              project={project}
              index={index}
              total={projects.length}
            />
          ))}
        </ol>
        {rest.length > 0 && <Index projects={rest} offset={STACKED} />}
        {more > 0 && (
          <PortfolioLink to={{ page: "work" }} className="plx-pill plx-all">
            All {page.projects.length} projects <span aria-hidden>→</span>
          </PortfolioLink>
        )}
      </div>
    </section>
  );
}
