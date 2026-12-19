/** projects/: the lead project as a diff, the rest as open files. */
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { host } from "../../format";
import { outcome } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import type { PageProject } from "../../types";
import { ghost, projectFile } from "./lib";
import { FileIcon, Nums, Tok } from "./shared";
import { fileProps } from "./view";

const TREE_ROWS = 6;

export function MetaLine({ project }: { project: PageProject }) {
  const parts = [
    project.case?.role ?? project.role,
    project.case?.timeline,
    project.case?.team,
  ].filter(Boolean);
  if (!parts.length) return null;
  return (
    <p className="tm-meta-line">
      {parts.map((part, index) => (
        <span key={index}>{index === 0 ? <b>{part}</b> : part}</span>
      ))}
    </p>
  );
}

/** What changed: the problem removed, the approach added. */
export function Diff({ project }: { project: PageProject }) {
  const problem = project.case?.problem;
  const approach = project.case?.approach.length
    ? project.case.approach
    : problem
      ? []
      : project.bullets;
  if (!problem && !approach.length) return null;
  return (
    <div
      className="tm-diff"
      role="group"
      aria-label={problem ? "Problem and approach" : "What changed"}
    >
      <div className="tm-diff-h tm-code-only" aria-hidden>
        <span>{problem ? "approach.diff" : "changes.diff"}</span>
        <span>
          <span className="tm-plus">+{approach.length}</span>{" "}
          {problem && <span className="tm-minus">−1</span>}
        </span>
      </div>
      {problem && (
        <div className="tm-dl tm-minus">
          <span aria-hidden>−</span>
          <span>
            <span className="tm-dl-label">Problem</span>
            {problem}
          </span>
        </div>
      )}
      {approach.map((line, index) => (
        <div className="tm-dl tm-plus" key={index}>
          <span aria-hidden>+</span>
          <span>
            {index === 0 && problem && (
              <span className="tm-dl-label">Approach</span>
            )}
            <Nums text={line} />
          </span>
        </div>
      ))}
    </div>
  );
}

export function Tags({ project }: { project: PageProject }) {
  const tools = project.case?.tools ?? [];
  if (!tools.length) return null;
  return (
    <ul className="tm-tags" aria-label="Tools">
      {tools.map((tool) => (
        <li className="tm-tag" key={tool}>
          {tool}
        </li>
      ))}
    </ul>
  );
}

function Links({ project }: { project: PageProject }) {
  return (
    <div className="tm-links">
      <PortfolioLink
        to={{ page: "project", path: project.path }}
        className={ghost}
        ariaLabel={`Read about ${project.name}`}
      >
        Read case
        <ArrowRight aria-hidden />
      </PortfolioLink>
      {project.url && (
        <a
          className={ghost}
          href={project.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {host(project.url)}
          <ArrowUpRight aria-hidden />
        </a>
      )}
    </div>
  );
}

function Tabs({
  project,
  featured,
}: {
  project: PageProject;
  featured?: boolean;
}) {
  return (
    <div className="tm-tabs" aria-hidden>
      <div className="tm-tab tm-on">
        <FileIcon kind="md" />
        {projectFile(project)}
        <span className="tm-x">×</span>
      </div>
      {featured && (
        <div className="tm-meta">
          <span className="tm-accent">★ featured</span>
          {project.case && <span>case study</span>}
        </div>
      )}
    </div>
  );
}

function Lead({ project }: { project: PageProject }) {
  const lead = project.case?.overview ?? project.summary;
  const result = outcome(project);
  return (
    <>
      {lead && <p className="tm-lead">{lead}</p>}
      {result && result !== lead && (
        <div className="tm-outcome">
          <span className="tm-dl-label">Outcome</span>
          <Nums text={result} />
        </div>
      )}
    </>
  );
}

function Featured({ project }: { project: PageProject }) {
  const id = `tm-p-${project.path}-h`;
  const diff = Boolean(
    project.case?.problem ||
    project.case?.approach.length ||
    project.bullets.length,
  );
  return (
    <article
      id={`tm-p-${project.path}`}
      className="tm-pane tm-feat"
      aria-labelledby={id}
      {...fileProps({
        file: `projects/${projectFile(project)}`,
        human: project.name,
        icon: "md",
        lang: "Markdown",
        depth: 1,
      })}
    >
      <Tabs project={project} featured />
      <div className="tm-proj">
        <div className={diff ? "tm-feat-grid" : ""}>
          <div>
            <h3 id={id}>
              <PortfolioLink to={{ page: "project", path: project.path }}>
                {project.name}
              </PortfolioLink>
            </h3>
            <MetaLine project={project} />
            <Lead project={project} />
            {project.case?.lessons && (
              <p className="tm-lesson">
                <Tok>// </Tok>
                <b>Lesson:</b> {project.case.lessons}
              </p>
            )}
          </div>
          <div>
            <Diff project={project} />
            <Tags project={project} />
            <Links project={project} />
          </div>
        </div>
      </div>
    </article>
  );
}

function Card({ project }: { project: PageProject }) {
  const id = `tm-p-${project.path}-h`;
  return (
    <article
      id={`tm-p-${project.path}`}
      className="tm-pane"
      aria-labelledby={id}
      {...fileProps({
        file: `projects/${projectFile(project)}`,
        human: project.name,
        icon: "md",
        lang: "Markdown",
        depth: 1,
      })}
    >
      <Tabs project={project} />
      <div className="tm-proj">
        <h3 id={id}>
          <PortfolioLink to={{ page: "project", path: project.path }}>
            {project.name}
          </PortfolioLink>
        </h3>
        <MetaLine project={project} />
        <Lead project={project} />
        <Tags project={project} />
        <Links project={project} />
      </div>
    </article>
  );
}

function Tree({
  projects,
  featured,
  more,
}: {
  projects: PageProject[];
  featured: PageProject;
  more: number;
}) {
  const rows = projects.slice(0, TREE_ROWS);
  const hidden = projects.length - rows.length + more;
  return (
    <div className="tm-tree-out" aria-hidden>
      <span className="tm-fg2">projects/</span>
      {rows.map((project, index) => (
        <div key={project.id}>
          {index === rows.length - 1 && !hidden ? "└── " : "├── "}
          {projectFile(project)}
          {project === featured && <span className="tm-star"> ★ featured</span>}
        </div>
      ))}
      {hidden > 0 && <div>└── … {hidden} more</div>}
    </div>
  );
}

export function Work({ page, limit }: KitProps & { limit?: number }) {
  const projects = limit ? page.projects.slice(0, limit) : page.projects;
  const featured = projects.find((project) => project.featured) ?? projects[0];
  if (!featured) return null;
  const rest = projects.filter((project) => project !== featured);
  const more = page.projects.length - projects.length;
  return (
    <section
      id="tm-work"
      className="tm-folder"
      aria-labelledby="tm-work-h"
      {...fileProps({
        file: "projects/",
        human: "Projects",
        icon: "dir",
        lang: "Directory",
      })}
    >
      <div className="tm-folder-head">
        <h2 className="tm-h2" id="tm-work-h">
          <Tok className="tm-mk">~/</Tok>
          Projects
        </h2>
        <Tree projects={projects} featured={featured} more={more} />
      </div>
      <Featured project={featured} />
      {rest.length > 0 && (
        <div className="tm-proj-grid">
          {rest.map((project) => (
            <Card key={project.id} project={project} />
          ))}
        </div>
      )}
      {more > 0 && (
        <p className="tm-all">
          <PortfolioLink to={{ page: "work" }} className={ghost}>
            All {page.projects.length} projects
            <ArrowRight aria-hidden />
          </PortfolioLink>
        </p>
      )}
    </section>
  );
}
