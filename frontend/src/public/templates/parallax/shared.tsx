/** Small pieces every Parallax section uses: the portrait, headings, lit words, marquees. */
import type { CSSProperties, ReactNode } from "react";
import { initials } from "../../format";
import type { PublicPage } from "../../types";

/**
 * The person's photo, or their initials set large in serif italic.
 *
 * `fill` adds a decorative copy of the photo for frames taller than a portrait (the hero's
 * arch): the photo itself keeps a portrait's shape, so a photo of any size or shape is cropped
 * gently, and the copy's bottom rows are stretched down the rest of the frame, so it carries
 * on in the photo's own colours.
 */
export function Portrait({
  page,
  className = "",
  eager = false,
  fill = false,
}: {
  page: PublicPage;
  className?: string;
  eager?: boolean;
  fill?: boolean;
}) {
  if (page.photo_url) {
    const loading = eager ? "eager" : "lazy";
    return (
      <>
        <img
          src={page.photo_url}
          alt={page.name}
          className={`plx-photo ${className}`}
          loading={loading}
          decoding="async"
        />
        {fill && (
          <span className="plx-photo-fill" aria-hidden="true">
            <img
              src={page.photo_url}
              alt=""
              loading={loading}
              decoding="async"
            />
          </span>
        )}
      </>
    );
  }
  return (
    <span className={`plx-mono ${className}`} role="img" aria-label={page.name}>
      <span aria-hidden>{initials(page.name)}</span>
    </span>
  );
}

/** A small label over a large heading, with an optional note beside it. */
export function SectionHead({
  label,
  title,
  aside,
  id,
}: {
  label: string;
  title: ReactNode;
  aside?: ReactNode;
  id?: string;
}) {
  return (
    <header className="plx-head">
      <p className="plx-label plx-dot-label">{label}</p>
      <h2 id={id} className="plx-h2" data-fit>
        {title}
      </h2>
      {aside && <div className="plx-head-aside">{aside}</div>}
    </header>
  );
}

/** A paragraph whose words light up one by one as it scrolls through the view. */
export function LitWords({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <p
      className={`plx-lit ${className}`}
      data-plx="cover"
      style={{ "--n": words.length } as CSSProperties}
    >
      <span className="plx-sr">{text}</span>
      <span aria-hidden>
        {words.map((word, index) => (
          <span
            key={index}
            className="plx-w"
            style={{ "--i": index } as CSSProperties}
          >
            {word}{" "}
          </span>
        ))}
      </span>
    </p>
  );
}

/** An endless row of words; doubled so the loop never shows a seam. */
export function Marquee({
  items,
  className = "",
  reverse = false,
}: {
  items: string[];
  className?: string;
  reverse?: boolean;
}) {
  if (!items.length) return null;
  const run = (copy: number) => (
    <span className="plx-run" aria-hidden={copy > 0 || undefined}>
      {items.map((item, index) => (
        <span key={`${copy}-${index}`} className="plx-run-item">
          {item}
          <span className="plx-star" aria-hidden>
            ✳
          </span>
        </span>
      ))}
    </span>
  );
  return (
    <div className={`plx-marquee ${className}`}>
      <div className={`plx-track ${reverse ? "plx-track-rev" : ""}`}>
        {run(0)}
        {run(1)}
      </div>
    </div>
  );
}
