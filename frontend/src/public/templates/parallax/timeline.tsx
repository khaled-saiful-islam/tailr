/**
 * Experience: a pinned aside whose year rolls like an odometer to the role in the
 * middle of the view, beside a list with a rail that fills as you read.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { yearsOfWork } from "../../format";
import { timeline } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { yearOf } from "./lib";
import { useScenesContext } from "./scenes";

const DIGITS = "0123456789".split("");

function Reel({ value }: { value: string }) {
  return (
    <span className="plx-reel" aria-hidden>
      {value.split("").map((digit, index) => (
        <span key={index} className="plx-reel-col">
          <span
            className="plx-reel-digits"
            style={{ "--d": Number(digit) } as CSSProperties}
          >
            {DIGITS.map((n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}

/** Which entry is in the middle of the view; works in the preview's box too. */
function useActive(count: number) {
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const { scroller } = useScenesContext();
  useEffect(() => {
    const el = list.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          setActive(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { root: scroller, rootMargin: "-48% 0px -50% 0px" },
    );
    el.querySelectorAll("[data-index]").forEach((item) =>
      observer.observe(item),
    );
    return () => observer.disconnect();
  }, [scroller, count]);
  return { list, active };
}

export function Timeline({ page }: KitProps) {
  const items = timeline(page);
  const { list, active } = useActive(items.length);
  const year = yearOf(items[active]?.period) ?? yearOf(items[0]?.period);
  const years = yearsOfWork(page);
  const roles = page.experiences.length;
  return (
    <section className="plx-xp" aria-labelledby="plx-xp-title">
      <div className="plx-wrap plx-xp-main">
        <div className="plx-xp-aside" data-plx-pin>
          <p className="plx-label plx-dot-label">Experience</p>
          <h2 id="plx-xp-title" className="plx-h2" data-fit>
            The path so far
          </h2>
          {year && (
            <div className="plx-xp-year">
              <Reel value={year} />
              <p className="plx-label">{items[active]?.org || "Since"}</p>
            </div>
          )}
          {years && (
            <p className="plx-xp-sum">
              {years}+ years · {roles} {roles === 1 ? "role" : "roles"}
            </p>
          )}
        </div>
        <ol className="plx-xp-list" data-plx="read" ref={list}>
          {items.map((item, index) => (
            <li
              key={`${item.title}-${item.period}-${index}`}
              data-index={index}
              className={index === active ? "is-on" : undefined}
            >
              <p className="plx-xp-period">
                {item.period}
                {item.current && <span className="plx-live">Now</span>}
                {item.kind === "education" && (
                  <span className="plx-xp-kind">Study</span>
                )}
              </p>
              <h3 className="plx-xp-title">{item.title}</h3>
              {item.org && <p className="plx-xp-org">{item.org}</p>}
              {item.lines.length > 0 && (
                <ul className="plx-xp-lines">
                  {item.lines.map((line) => (
                    <li key={line}>{line}</li>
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
