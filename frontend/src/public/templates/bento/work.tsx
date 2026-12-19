/** Projects as tiles: the lead one large and dark, the rest in pairs. */
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { outcome, projectYear } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import { useRoute } from "../../portfolio/routing";
import type { PageProject } from "../../types";
import { firstFigure } from "./layout";
import { Label, Section, SectionHead, Tile, type Span } from "./shared";

/** The person's picture of the project, set like a window on a desk. */
export function Shot({
  project,
  eager = false,
}: {
  project: PageProject;
  eager?: boolean;
}) {
  if (!project.image_url) return null;
  return (
    <span className="bn-shot">
      <img
        src={project.image_url}
        alt=""
        width={project.image_width ?? undefined}
        height={project.image_height ?? undefined}
        loading={eager ? "eager" : "lazy"}
        draggable={false}
      />
    </span>
  );
}

/** With no picture: the project's headline figure, or its first letter, set large. */
function Poster({ project }: { project: PageProject }) {
  const text = outcome(project);
  const figure = firstFigure(text) ?? firstFigure(project.bullets.join(" "));
  return (
    <span className="bn-poster" aria-hidden>
      {figure ? (
        <b>{figure}</b>
      ) : (
        <b className="is-letter">{project.name[0]?.toUpperCase()}</b>
      )}
    </span>
  );
}

function meta(project: PageProject): string {
  return [project.role ?? project.case?.role, projectYear(project)]
    .filter(Boolean)
    .join(" · ");
}

function Lead({ project, index }: { project: PageProject; index: number }) {
  const study = project.case;
  const steps = study?.approach.slice(0, 3) ?? [];
  return (
    <Tile className="bn-lead" span={{ lg: 4, md: 2, rows: 2 }} index={index}>
      <span className="bn-lead-glow" aria-hidden />
      <div className="bn-lead-copy">
        <div>
          <p className="bn-tags">
            {project.featured && <span className="bn-tag">Featured</span>}
            {meta(project) && <span className="bn-label">{meta(project)}</span>}
          </p>
          <h3 className="bn-lead-title">
            <PortfolioLink
              to={{ page: "project", path: project.path }}
              className="bn-stretch"
            >
              {project.name}
            </PortfolioLink>
          </h3>
          {outcome(project) && (
            <p className="bn-lead-sum">{outcome(project)}</p>
          )}
        </div>
        <div className="bn-lead-foot">
          {study && study.tools.length > 0 && (
            <ul className="bn-tools">
              {study.tools.slice(0, 5).map((tool) => (
                <li key={tool} className="bn-tool">
                  {tool}
                </li>
              ))}
            </ul>
          )}
          <span className="bn-more">
            {study ? "Case study" : "Read more"} <ArrowRight aria-hidden />
          </span>
        </div>
      </div>
      <div className="bn-lead-visual">
        {project.image_url ? (
          <Shot project={project} eager />
        ) : steps.length ? (
          <ol className="bn-steps" aria-label="The approach">
            {steps.map((step, number) => (
              <li key={step}>
                <span>{String(number + 1).padStart(2, "0")}</span>
                {step}
              </li>
            ))}
          </ol>
        ) : (
          <Poster project={project} />
        )}
      </div>
    </Tile>
  );
}

function Card({
  project,
  span,
  index,
}: {
  project: PageProject;
  span: Span;
  index: number;
}) {
  const wide = span.lg === 4;
  return (
    <Tile
      className={`bn-card ${wide ? "is-wide" : ""}`}
      span={span}
      index={index}
    >
      <div className="bn-stage">
        {project.image_url ? (
          <Shot project={project} />
        ) : (
          <Poster project={project} />
        )}
      </div>
      <div className="bn-card-copy">
        <div>
          {meta(project) && (
            <Label className="bn-card-meta">{meta(project)}</Label>
          )}
          <h3>
            <PortfolioLink
              to={{ page: "project", path: project.path }}
              className="bn-stretch"
            >
              {project.name}
            </PortfolioLink>
          </h3>
          {outcome(project) && <p>{outcome(project)}</p>}
        </div>
        <ArrowUpRight className="bn-card-arrow" aria-hidden />
      </div>
    </Tile>
  );
}

export function Work({ page, limit }: KitProps & { limit?: number }) {
  const { onePage } = useRoute();
  const all = page.projects;
  const list = limit ? all.slice(0, limit) : all;
  const lead = list.find((project) => project.featured) ?? list[0];
  if (!lead) return null;
  const rest = list.filter((project) => project.id !== lead.id);
  return (
    <Section label="Work">
      <SectionHead
        eyebrow="selected work"
        title="Things I've built"
        aside={
          limit && all.length > list.length && !onePage ? (
            <PortfolioLink to={{ page: "work" }} className="bn-more">
              All {all.length} projects <ArrowRight aria-hidden />
            </PortfolioLink>
          ) : all.length > 1 ? (
            `${all.length} projects`
          ) : undefined
        }
      />
      <div className="bn-grid bn-work">
        <Lead project={lead} index={0} />
        {rest.map((project, index) => {
          const last = index === rest.length - 1;
          const alone = last && rest.length % 2 === 1;
          return (
            <Card
              key={project.id}
              project={project}
              index={index + 1}
              span={{ lg: alone ? 4 : 2, md: alone ? 2 : 1, rows: 2 }}
            />
          );
        })}
      </div>
    </Section>
  );
}
