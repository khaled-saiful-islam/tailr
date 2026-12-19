/** experience.ts, education.yml and skills.json: a career, read as source. */
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import {
  dateRange,
  shows,
  SKILL_LABEL,
  yearRange,
  yearsOfWork,
} from "../../format";
import type { KitProps } from "../../portfolio/PortfolioSite";
import type { PageExperience, PublicPage } from "../../types";
import { depth } from "./lib";
import { Blank, CodeLine, Heading, Nums, Pane, Tok } from "./shared";
import { YamlList } from "./yaml";

function Field({
  name,
  level,
  add,
  className = "",
  children,
}: {
  name: string;
  level: number;
  add: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`tm-ln tm-big ${add ? "tm-add" : ""} ${className}`}
      style={depth(level)}
    >
      <Tok>
        <span className="tm-p">{name}</span>
        <span className="tm-pu">: </span>
        <span className="tm-s">"</span>
      </Tok>
      {children}
      <Tok>
        <span className="tm-s">"</span>
        <span className="tm-pu">,</span>
      </Tok>
    </span>
  );
}

function Role({ role, index }: { role: PageExperience; index: number }) {
  const add = role.current;
  const id = `tm-role-${index}`;
  return (
    <article
      className={`tm-role ${index === 0 ? "tm-first" : ""}`}
      aria-labelledby={id}
    >
      <CodeLine level={1} add={add}>
        <span className="tm-pu">{"{"}</span>
      </CodeLine>
      <h3 className="tm-role-h" id={id}>
        <Field name="title" level={2} add={add}>
          <span className="tm-v-title">{role.title}</span>
        </Field>
        <span className="sr-only">, </span>
        <Field name="company" level={2} add={add}>
          <span className="tm-v-co">{role.company}</span>
        </Field>
      </h3>
      <p
        className={`tm-ln tm-period-ln ${add ? "tm-add" : ""}`}
        style={depth(2)}
      >
        <Tok>
          <span className="tm-p">period</span>
          <span className="tm-pu">: </span>
          <span className="tm-s">"</span>
        </Tok>
        <span className="tm-when">
          {dateRange(role.start, role.end, role.current)}
        </span>
        <Tok>
          <span className="tm-s">"</span>
          <span className="tm-pu">,</span>
        </Tok>
        {role.location && (
          <span className="tm-c">
            <Tok> // </Tok>
            {role.location}
          </span>
        )}
        {role.current && (
          <span className="tm-badge-now">
            <i aria-hidden />
            current
          </span>
        )}
      </p>
      {role.summary && (
        <p className={`tm-ln tm-hang ${add ? "tm-add" : ""}`} style={depth(2)}>
          <Tok>
            <span className="tm-p">about</span>
            <span className="tm-pu">: </span>
            <span className="tm-s">"</span>
          </Tok>
          <span className="tm-v-str">{role.summary}</span>
          <Tok>
            <span className="tm-s">"</span>
            <span className="tm-pu">,</span>
          </Tok>
        </p>
      )}
      {role.bullets.length > 0 && (
        <>
          <CodeLine level={2} add={add}>
            <span className="tm-p">impact</span>
            <span className="tm-pu">: [</span>
          </CodeLine>
          <ul className="tm-bullets">
            {role.bullets.map((bullet, line) => (
              <li
                key={line}
                className={`tm-ln tm-hang tm-bullet ${add ? "tm-add" : ""}`}
                style={depth(3)}
              >
                <Tok className="tm-q">"</Tok>
                <Nums text={bullet} />
                <Tok className="tm-q">",</Tok>
              </li>
            ))}
          </ul>
          <CodeLine level={2} add={add}>
            <span className="tm-pu">],</span>
          </CodeLine>
        </>
      )}
      <CodeLine level={1} add={add}>
        <span className="tm-pu">{"},"}</span>
      </CodeLine>
    </article>
  );
}

function Experience({ page }: { page: PublicPage }) {
  const count = page.experiences.length;
  const years = yearsOfWork(page);
  const roles = `${count} ${count === 1 ? "role" : "roles"}`;
  return (
    <Pane
      id="tm-experience"
      file="experience.ts"
      human="Experience"
      icon="ts"
      lang="TypeScript"
      label="tm-experience-h"
      meta={
        <>
          <span>TypeScript</span>
          <span>{roles}</span>
        </>
      }
    >
      <div className="tm-code">
        <Heading id="tm-experience-h" mark="//">
          Experience
        </Heading>
        <p className="tm-ln tm-sub">
          <Tok>// </Tok>
          {years ? `${years}+ years across ${roles}.` : `${roles}.`}
        </p>
        <Blank />
        <CodeLine>
          <span className="tm-k">type</span> <span className="tm-t">Role</span>{" "}
          <span className="tm-pu">= {"{"}</span>{" "}
          <span className="tm-p">title</span>
          <span className="tm-pu">:</span> <span className="tm-t">string</span>
          <span className="tm-pu">; …</span>{" "}
          <span className="tm-pu">{"}"}</span>
        </CodeLine>
        <Blank />
        <CodeLine>
          <span className="tm-k">export const</span>{" "}
          <span className="tm-fn">experience</span>
          <span className="tm-pu">:</span> <span className="tm-t">Role</span>
          <span className="tm-pu">[] = [</span>
        </CodeLine>
        {page.experiences.map((role, index) => (
          <Role key={`${role.company}-${index}`} role={role} index={index} />
        ))}
        <CodeLine>
          <span className="tm-pu">];</span>
        </CodeLine>
      </div>
    </Pane>
  );
}

function Education({ page }: { page: PublicPage }) {
  if (!shows(page, "education")) return null;
  return (
    <Pane
      id="tm-education"
      file="education.yml"
      human="Education"
      icon="yml"
      lang="YAML"
      label="tm-education-h"
    >
      <div className="tm-code">
        <Heading id="tm-education-h" mark="#">
          Education
        </Heading>
        <YamlList
          label="education"
          items={page.education.map((item) => ({
            key: "degree",
            title:
              [item.qualification, item.field].filter(Boolean).join(", ") ||
              item.institution,
            rows: [
              [
                "school",
                item.qualification || item.field ? item.institution : null,
              ],
              ["years", yearRange(item.start_year, item.end_year)],
              ["grade", item.grade],
            ],
          }))}
        />
      </div>
    </Pane>
  );
}

function Group({
  label,
  last,
  brackets = "[]",
  children,
}: {
  label: string;
  last: boolean;
  brackets?: "[]" | "{}";
  children: ReactNode;
}) {
  const [open, close] = brackets;
  return (
    <details className="tm-fold" open>
      <summary className="tm-ln" style={depth(1)}>
        <span className="tm-fold-ic" aria-hidden>
          <ChevronDown />
        </span>
        <Tok className="tm-p">"</Tok>
        <span className="tm-p tm-skill-key">{label}</span>
        <Tok>
          <span className="tm-p">"</span>
          <span className="tm-pu">: {open}</span>
          <span className="tm-closed">
            <span className="tm-ellip">…</span>
            <span className="tm-pu">
              {close}
              {last ? "" : ","}
            </span>
          </span>
        </Tok>
      </summary>
      {children}
      <CodeLine level={1}>
        <span className="tm-pu">
          {close}
          {last ? "" : ","}
        </span>
      </CodeLine>
    </details>
  );
}

function Skills({ page }: { page: PublicPage }) {
  const groups = shows(page, "skills")
    ? page.skills.filter((group) => group.names.length)
    : [];
  const languages = shows(page, "languages") ? page.languages : [];
  if (!groups.length && !languages.length) return null;
  return (
    <Pane
      id="tm-skills"
      file="skills.json"
      human="Skills"
      icon="json"
      lang="JSON with Comments"
      label="tm-skills-h"
    >
      <div className="tm-code">
        <Heading id="tm-skills-h" mark="//">
          Skills
        </Heading>
        <CodeLine>
          <span className="tm-pu">{"{"}</span>
        </CodeLine>
        {groups.map((group, index) => (
          <Group
            key={group.category}
            label={SKILL_LABEL[group.category] ?? group.category}
            last={index === groups.length - 1 && !languages.length}
          >
            <ul className="tm-ln tm-chips" style={depth(2)}>
              {group.names.map((name, at) => (
                <li className="tm-chip" key={name}>
                  <Tok>"</Tok>
                  {name}
                  <Tok>"</Tok>
                  {at < group.names.length - 1 && (
                    <Tok className="tm-pu">,</Tok>
                  )}
                </li>
              ))}
            </ul>
          </Group>
        ))}
        {languages.length > 0 && (
          <Group label="Languages" last brackets="{}">
            <ul className="tm-ln tm-chips" style={depth(2)}>
              {languages.map((language, at) => (
                <li className="tm-chip" key={language.name}>
                  <Tok>"</Tok>
                  {language.name}
                  <Tok>"</Tok>
                  {language.proficiency && (
                    <span className="tm-pro">
                      <Tok className="tm-pu">: </Tok>
                      <span className="sr-only">, </span>
                      <Tok className="tm-c">"</Tok>
                      <span className="tm-c">{language.proficiency}</span>
                      <Tok className="tm-c">"</Tok>
                    </span>
                  )}
                  {at < languages.length - 1 && <Tok className="tm-pu">,</Tok>}
                </li>
              ))}
            </ul>
          </Group>
        )}
        <CodeLine>
          <span className="tm-pu">{"}"}</span>
        </CodeLine>
      </div>
    </Pane>
  );
}

/** Roles, then studies, then skills: each its own file. */
export function Timeline({ page }: KitProps) {
  return (
    <div className="tm-stack">
      <Experience page={page} />
      <Education page={page} />
      <Skills page={page} />
    </div>
  );
}
