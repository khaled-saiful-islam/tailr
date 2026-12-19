/** README.md: a terminal that runs `whoami`, then prints who the person is. */
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import {
  availabilityText,
  currentRole,
  host,
  initials,
  yearsOfWork,
} from "../../format";
import { ContactAction, CvAction } from "../../parts/actions";
import { figures, visible } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import type { PublicPage } from "../../types";
import { ghost, handle, hostName, primary } from "./lib";
import { Nums, Prompt, TermBar } from "./shared";
import { fileProps, useTerminal } from "./view";

const START = 380;
const STEP = 75;
const SETTLE = 260;

/** Types a command once, then lets the output in. Skipped for less motion. */
function useTyping(command: string, enabled: boolean) {
  const [count, setCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const animate = enabled && !finished;
  useEffect(() => {
    if (!animate) return;
    const timers = [...command].map((_, index) =>
      window.setTimeout(() => setCount(index + 1), START + index * STEP),
    );
    timers.push(
      window.setTimeout(
        () => setFinished(true),
        START + command.length * STEP + SETTLE,
      ),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [animate, command]);
  const done = finished || !enabled;
  return { typed: done ? command : command.slice(0, count), done };
}

function Avatar({ page }: { page: PublicPage }) {
  return (
    <figure className="tm-avatar tm-reveal">
      {page.photo_url ? (
        <>
          <img
            className="tm-avatar-img"
            src={page.photo_url}
            alt={`Photo of ${page.name}`}
          />
          <span className="tm-avatar-tag tm-code-only" aria-hidden>
            {handle(page)}.jpg
          </span>
        </>
      ) : (
        <span className="tm-avatar-mono" aria-hidden>
          {initials(page.name)}
        </span>
      )}
    </figure>
  );
}

function RoleLine({ page }: { page: PublicPage }) {
  const role = currentRole(page);
  const company = role?.current ? role.company : null;
  const parts = [
    page.headline && (
      <span key="role" className="tm-role-t">
        {page.headline}
      </span>
    ),
    company && <span key="co">{company}</span>,
    page.location && (
      <span key="loc" className="tm-loc">
        {page.location}
      </span>
    ),
  ].filter(Boolean);
  if (!parts.length) return null;
  return (
    <p className="tm-hero-role tm-reveal">
      {parts.map((part, index) => (
        <span key={index} className="tm-role-part">
          {index > 0 && (
            <span
              className={`tm-sep ${index > 1 ? "tm-sep-2" : ""}`}
              aria-hidden
            >
              /
            </span>
          )}
          {part}
        </span>
      ))}
    </p>
  );
}

/** neofetch: quick facts, each from the profile, missing rows left out. */
function facts(page: PublicPage): { key: string; value: string }[] {
  const years = yearsOfWork(page);
  const stack =
    page.skills.find((group) => group.category === "technical") ??
    page.skills.find((group) => group.category === "tool");
  const study = page.education[0];
  const rows = [
    { key: "uptime", value: years ? `${years}+ years` : "" },
    {
      key: "focus",
      value: page.expertise
        .slice(0, 2)
        .map((item) => item.title)
        .join(", "),
    },
    { key: "stack", value: stack?.names.slice(0, 3).join(", ") ?? "" },
    {
      key: "edu",
      value: study
        ? [study.qualification || study.field, study.institution]
            .filter(Boolean)
            .join(", ")
        : "",
    },
    { key: "cert", value: page.certifications[0]?.name ?? "" },
    { key: "speaks", value: page.languages.map((l) => l.name).join(", ") },
  ];
  return rows.filter((row) => row.value);
}

function Fetch({ page }: { page: PublicPage }) {
  const rows = facts(page);
  if (rows.length < 2) return null;
  const where = hostName(page);
  return (
    <div className="tm-fetch tm-reveal tm-code-only">
      <div className="tm-fetch-h" aria-hidden>
        <span className="tm-u">{handle(page)}</span>
        {where && (
          <>
            @<span className="tm-u">{where}</span>
          </>
        )}
      </div>
      <div className="tm-fetch-rule" aria-hidden />
      <dl aria-label="Quick facts">
        {rows.map((row) => (
          <div key={row.key}>
            <dt>{row.key}</dt>
            <dd title={row.value}>{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="tm-swatches" aria-hidden>
        {["fg-4", "k", "s", "n", "p", "t", "f"].map((swatch) => (
          <i key={swatch} style={{ background: `var(--tm-${swatch})` }} />
        ))}
      </div>
    </div>
  );
}

function Value({ value }: { value: string }) {
  const match = /^([\d.,]+)(\D.*)?$/.exec(value.trim());
  if (!match) return <>{value}</>;
  return (
    <>
      {match[1]}
      {match[2] && <em>{match[2]}</em>}
    </>
  );
}

function Impact({ page }: { page: PublicPage }) {
  const stats = figures(page).slice(0, 4);
  if (!stats.length) return null;
  return (
    <>
      <Prompt page={page} command={`impact --top ${stats.length}`} />
      <h2 className="sr-only">Highlights</h2>
      <dl className="tm-stats tm-reveal" data-count={stats.length}>
        {stats.map((stat, index) => (
          <div className="tm-stat" key={`${stat.value}-${stat.label}`}>
            <span className="tm-idx" aria-hidden>
              [{index}]
            </span>
            <dt className="tm-l">{stat.label}</dt>
            <dd className="tm-v">
              <Value value={stat.value} />
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Actions({ page, preview }: KitProps) {
  const contact = visible(page, "contact");
  return (
    <div className="tm-ctas tm-reveal">
      {contact ? (
        <PortfolioLink
          to={{ page: "contact" }}
          className={`${primary} tm-btn-lg`}
        >
          Get in touch
          <ArrowRight aria-hidden />
        </PortfolioLink>
      ) : (
        <ContactAction
          page={page}
          preview={preview}
          className={`${primary} tm-btn-lg`}
        />
      )}
      <CvAction
        page={page}
        preview={preview}
        className={`${ghost} tm-btn-lg`}
      />
      {page.links.slice(0, 2).map((link) => (
        <a
          key={link.url}
          href={link.url}
          target="_blank"
          rel="me noopener noreferrer"
          className={`${ghost} tm-btn-lg`}
        >
          {link.label || host(link.url)}
          <ArrowUpRight aria-hidden />
        </a>
      ))}
    </div>
  );
}

export function Hero(props: KitProps) {
  const { page } = props;
  const { view } = useTerminal();
  const reduced = useReducedMotion();
  const { typed, done } = useTyping("whoami", view === "code" && !reduced);
  const where = hostName(page);
  const available = availabilityText(page);
  return (
    <section
      id="tm-intro"
      className={`tm-pane tm-term ${done ? "" : "tm-typing"}`}
      aria-labelledby="tm-name"
      {...fileProps({
        file: "README.md",
        human: "Intro",
        icon: "md",
        lang: "zsh",
      })}
    >
      <TermBar
        title={`${handle(page)}${where ? `@${where}` : ""}: ~/portfolio — zsh`}
        icon="term"
        size="zsh"
      />
      <div className="tm-term-body">
        <Prompt page={page} command={typed} caret={!done} />
        <div className="tm-out">
          <div className="tm-who-head">
            <Avatar page={page} />
            <h1 id="tm-name" className="tm-hero-name tm-reveal" data-fit>
              {page.name}
            </h1>
            <RoleLine page={page} />
          </div>
          <div className="tm-who-grid">
            <div>
              {page.hero_line && (
                <p className="tm-hero-line tm-reveal">{page.hero_line}</p>
              )}
              {page.summary && (
                <p className="tm-hero-sum tm-reveal">
                  <Nums text={page.summary} />
                </p>
              )}
              {available && (
                <p className="tm-hero-open tm-reveal tm-normal-only">
                  <span className="tm-pulse" aria-hidden />
                  {available}
                </p>
              )}
            </div>
            <Fetch page={page} />
          </div>
        </div>
        <Impact page={page} />
        <Actions {...props} />
        <Prompt page={page} caret className="tm-idle tm-reveal" />
      </div>
    </section>
  );
}
