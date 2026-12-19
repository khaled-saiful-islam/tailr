/** One project's page: the name set large, its image on a mat, the case, the next project. */
import type { ReactNode } from "react";
import { host } from "../../format";
import { projectYear } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import { useRoute } from "../../portfolio/routing";
import type { PageProject } from "../../types";
import { Shot } from "./work";

function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="plx-part">
      <h2 className="plx-label">{label}</h2>
      <div className="plx-part-body">{children}</div>
    </section>
  );
}

function Facts({ project }: { project: PageProject }) {
  const study = project.case;
  const facts = [
    { label: "Role", value: study?.role || project.role },
    { label: "When", value: projectYear(project) },
    { label: "Team", value: study?.team },
  ].filter((fact) => fact.value);
  if (!facts.length && !project.url) return null;
  return (
    <dl className="plx-pfacts">
      {facts.map((fact) => (
        <div key={fact.label}>
          <dt className="plx-label">{fact.label}</dt>
          <dd>{fact.value}</dd>
        </div>
      ))}
      {project.url && (
        <div>
          <dt className="plx-label">Live</dt>
          <dd>
            <a
              href={project.url}
              target="_blank"
              rel="nofollow ugc noopener noreferrer"
            >
              {host(project.url)} <span aria-hidden>↗</span>
            </a>
          </dd>
        </div>
      )}
    </dl>
  );
}

function Case({ project }: { project: PageProject }) {
  const study = project.case;
  if (!study) {
    return project.bullets.length > 0 ? (
      <Part label="What happened">
        <ul className="plx-plist">
          {project.bullets.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Part>
    ) : null;
  }
  return (
    <>
      {study.problem && (
        <Part label="The problem">
          <p>{study.problem}</p>
        </Part>
      )}
      {study.approach.length > 0 && (
        <Part label="The approach">
          <ol className="plx-plist plx-plist-n">
            {study.approach.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Part>
      )}
      {study.outcome && (
        <Part label="The outcome">
          <p className="plx-poutcome">{study.outcome}</p>
        </Part>
      )}
      {study.lessons && (
        <Part label="What I learned">
          <p>{study.lessons}</p>
        </Part>
      )}
      {study.tools.length > 0 && (
        <Part label="Tools">
          <ul className="plx-tags">
            {study.tools.map((tool) => (
              <li key={tool}>{tool}</li>
            ))}
          </ul>
        </Part>
      )}
    </>
  );
}

export function Project({
  project,
  next,
}: KitProps & { project: PageProject; next: PageProject | null }) {
  const { onePage } = useRoute();
  const back = onePage
    ? ({ page: "home", section: "work" } as const)
    : ({ page: "work" } as const);
  const gallery = project.case?.gallery ?? [];
  const lead = project.case?.overview ?? project.summary;
  return (
    <article className="plx-project" aria-labelledby="plx-project-title">
      <div className="plx-wrap">
        <PortfolioLink to={back} className="plx-back">
          <span aria-hidden>←</span> All work
        </PortfolioLink>
        <p className="plx-label plx-dot-label">{project.role || "Project"}</p>
        <h1 id="plx-project-title" className="plx-ptitle" data-fit>
          {project.name}
        </h1>
        {lead && <p className="plx-plead">{lead}</p>}
        <Facts project={project} />
      </div>
      <div className="plx-wrap">
        <Shot project={project} large />
      </div>
      <div className="plx-wrap plx-pcase">
        <Case project={project} />
      </div>
      {gallery.length > 0 && (
        <div className="plx-wrap plx-gallery">
          {gallery.map((image, index) => (
            <figure key={image.url} className="plx-shot">
              <div className="plx-shot-in" data-plx="cover">
                <img
                  src={image.url}
                  alt={`${project.name}, picture ${index + 1}`}
                  width={image.width}
                  height={image.height}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </figure>
          ))}
        </div>
      )}
      {next && (
        <div className="plx-wrap">
          <PortfolioLink
            to={{ page: "project", path: next.path }}
            className="plx-next"
          >
            <span className="plx-label">Next project</span>
            <span className="plx-next-name" data-fit>
              {next.name}
            </span>
            <span className="plx-next-arrow" aria-hidden>
              →
            </span>
          </PortfolioLink>
        </div>
      )}
    </article>
  );
}
