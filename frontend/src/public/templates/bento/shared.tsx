/** Bento's building blocks: the tile, its label, section heads and link icons. */
import { useInView } from "motion/react";
import { Fragment, useRef, type CSSProperties, type ReactNode } from "react";
import { host } from "../../format";
import { figuresIn } from "./layout";

export const primary = "bn-btn bn-btn-primary";
export const ghost = "bn-btn bn-btn-ghost";

/** Where a tile sits: columns on four and two columns, and rows it spans. */
export interface Span {
  lg?: number;
  md?: number;
  rows?: number;
}

/**
 * One tile. It rises into place the first time it scrolls into view, a beat
 * after the tile before it (`index`), and lights up under the pointer.
 */
export function Tile({
  className = "",
  index = 0,
  span,
  label,
  children,
}: {
  className?: string;
  index?: number;
  span?: Span;
  /** Names the tile for screen readers when it has no heading of its own. */
  label?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useInView(ref, { once: true, amount: 0.12 });
  const style = {
    "--d": `${Math.min(index, 8) * 70}ms`,
    ...(span?.lg ? { "--c": span.lg } : {}),
    ...(span?.md ? { "--cm": span.md } : {}),
    ...(span?.rows ? { "--r": span.rows } : {}),
  } as CSSProperties;
  return (
    <div
      ref={ref}
      role={label ? "group" : undefined}
      aria-label={label}
      className={`bn-tile ${shown ? "is-in" : ""} ${className}`}
      style={style}
    >
      {children}
    </div>
  );
}

export function Label({
  children,
  live = false,
  className = "",
}: {
  children: ReactNode;
  live?: boolean;
  className?: string;
}) {
  return (
    <span className={`bn-label ${className}`}>
      <span className={live ? "bn-pulse" : "bn-ldot"} aria-hidden />
      {children}
    </span>
  );
}

export function SectionHead({
  eyebrow,
  title,
  aside,
  id,
}: {
  eyebrow: string;
  title: string;
  aside?: ReactNode;
  id?: string;
}) {
  return (
    <div className="bn-sec-head">
      <div>
        <Label className="bn-eyebrow">{eyebrow}</Label>
        <h2 id={id}>{title}</h2>
      </div>
      {aside && <div className="bn-sec-aside">{aside}</div>}
    </div>
  );
}

export function Section({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={label} className={`bn-section ${className}`}>
      {children}
    </section>
  );
}

/** Prose with its figures in bold: "cut cost by **38%**". */
export function WithFigures({ text }: { text: string }) {
  return (
    <>
      {figuresIn(text).map((part, index) =>
        part.figure ? (
          <strong key={index}>{part.text}</strong>
        ) : (
          <Fragment key={index}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

const GITHUB =
  "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";
const LINKEDIN =
  "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z";

/** The site's own mark for GitHub and LinkedIn; a plain link mark otherwise. */
export function LinkMark({ url }: { url: string }) {
  const site = host(url);
  const path = site.endsWith("github.com")
    ? GITHUB
    : site.endsWith("linkedin.com")
      ? LINKEDIN
      : null;
  if (!path) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className="bn-mark">
        <path
          d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="bn-mark">
      <path d={path} fill="currentColor" />
    </svg>
  );
}
