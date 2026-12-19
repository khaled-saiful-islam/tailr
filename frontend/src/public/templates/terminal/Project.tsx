/** projects/<name>.md: one project, opened as its own file. */
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { host } from "../../format";
import { outcome } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import type { PageProject } from "../../types";
import { ghost, projectFile } from "./lib";
import { FileIcon, Nums, Tok } from "./shared";
import { fileProps } from "./view";
import { Diff, MetaLine, Tags } from "./work";

function Images({ project }: { project: PageProject }) {
  const images = [
    ...(project.image_url
      ? [
          {
            url: project.image_url,
            width: project.image_width,
            height: project.image_height,
          },
        ]
      : []),
    ...(project.case?.gallery ?? []),
  ];
  if (!images.length) return null;
  return (
    <div className="tm-gallery">
      {images.map((image, index) => (
        <figure key={image.url} className="tm-shot">
          <img
            src={image.url}
            width={image.width ?? undefined}
            height={image.height ?? undefined}
            alt={`${project.name}, image ${index + 1}`}
            loading="lazy"
          />
        </figure>
      ))}
    </div>
  );
}

function Body({ project }: { project: PageProject }) {
  const story = project.case;
  const lead = story?.overview ?? project.summary;
  const result = outcome(project);
  const bullets =
    story?.approach.length || !story?.problem ? [] : project.bullets;
  return (
    <div className="tm-feat-grid">
      <div>
        {lead && <p className="tm-lead">{lead}</p>}
        {result && result !== lead && (
          <div className="tm-outcome">
            <span className="tm-dl-label">Outcome</span>
            <Nums text={result} />
          </div>
        )}
        {bullets.length > 0 && (
          <ul className="tm-plain-list">
            {bullets.map((bullet, index) => (
              <li key={index}>
                <Nums text={bullet} />
              </li>
            ))}
          </ul>
        )}
        {story?.lessons && (
          <p className="tm-lesson">
            <Tok>// </Tok>
            <b>Lesson:</b> {story.lessons}
          </p>
        )}
      </div>
      <div>
        <Diff project={project} />
        <Tags project={project} />
        {project.url && (
          <div className="tm-links">
            <a
              className={ghost}
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {host(project.url)}
              <ArrowUpRight aria-hidden />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export function Project({
  project,
  next,
}: KitProps & { project: PageProject; next: PageProject | null }) {
  return (
    <div className="tm-stack">
      <article
        id="tm-project"
        className="tm-pane tm-feat"
        aria-labelledby="tm-project-h"
        {...fileProps({
          file: `projects/${projectFile(project)}`,
          human: project.name,
          icon: "md",
          lang: "Markdown",
        })}
      >
        <div className="tm-tabs" aria-hidden>
          <div className="tm-tab tm-on">
            <FileIcon kind="md" />
            {projectFile(project)}
            <span className="tm-x">×</span>
          </div>
          <div className="tm-meta">
            <span>Markdown</span>
            {project.case && <span>case study</span>}
          </div>
        </div>
        <div className="tm-proj tm-proj-page">
          <PortfolioLink to={{ page: "work" }} className="tm-back">
            <ArrowLeft aria-hidden />
            <span className="tm-code-only" aria-hidden>
              cd ../projects
            </span>
            <span className="tm-normal-only">All projects</span>
          </PortfolioLink>
          <h1 id="tm-project-h" className="tm-proj-title" data-fit>
            {project.name}
          </h1>
          <MetaLine project={project} />
          <Body project={project} />
          <Images project={project} />
        </div>
      </article>
      {next && (
        <nav aria-label="Next project" className="tm-next-wrap">
          <PortfolioLink
            to={{ page: "project", path: next.path }}
            className="tm-next"
          >
            <span className="tm-next-k">Next</span>
            <span className="tm-next-name">
              <FileIcon kind="md" />
              <span className="tm-code-only" aria-hidden>
                {projectFile(next)}
              </span>
              <span className="tm-normal-only">{next.name}</span>
            </span>
            <ArrowRight aria-hidden />
          </PortfolioLink>
        </nav>
      )}
    </div>
  );
}
