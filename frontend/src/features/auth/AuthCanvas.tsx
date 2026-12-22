import type { CSSProperties } from "react";
import { JOB_SITES } from "@/lib/jobSites";

/** A three-word step, each printed on its own ink: teal, pink, and the two overprinted. */
const STEPS: { word: string; line: string; chip: CSSProperties }[] = [
  {
    word: "Find",
    line: `Every morning Tailr searches ${JOB_SITES} for you.`,
    chip: {
      "--label-bg": "var(--teal-deep)",
      "--label-fg": "var(--on-deep)",
      "--label-edge": "transparent",
    } as CSSProperties,
  },
  {
    word: "Measure",
    line: "Each job is measured against your CV, so the best match comes first.",
    chip: {
      "--label-bg": "var(--pink)",
      "--label-fg": "var(--on-pink)",
      "--label-edge": "transparent",
    } as CSSProperties,
  },
  {
    word: "Write",
    line: "Pick one: your CV and cover letter, from your real experience. You send it.",
    chip: {
      "--label-bg": "var(--over)",
      "--label-fg": "var(--on-deep)",
      "--label-edge": "transparent",
    } as CSSProperties,
  },
];

/**
 * The cover's poster: Tailr's promise (PRODUCT.md) set big in condensed display type,
 * the key word on a pink highlighter swipe, then the three things Tailr does.
 */
export function Poster() {
  return (
    <div>
      <p
        className="font-display font-[800] leading-[0.9] tracking-[-0.015em] [font-stretch:75%]"
        style={{ fontSize: "clamp(3rem, 1.2rem + 4.8vw, 6rem)" }}
      >
        Jobs that <span className="highlight">fit</span> you.
      </p>
      <p
        className="mt-4 max-w-[24ch] font-display font-[750] leading-[1.02] text-ink-2 [font-stretch:75%] lg:mt-5"
        style={{ fontSize: "clamp(1.375rem, 0.9rem + 1vw, 2rem)" }}
      >
        And an application written for each.
      </p>
      <ol className="mt-10 hidden max-w-[46rem] grid-cols-3 gap-7 md:grid xl:mt-12">
        {STEPS.map((step) => (
          <li key={step.word} className="rule-top">
            <span className="label-chip" style={step.chip}>
              {step.word}
            </span>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-2">
              {step.line}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Behind the form: a second sheet printed a little off register in pale pink. Its offset
 * is the sheet's only depth. Decoration only; hidden on phones.
 */
export function SheetDecor() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 hidden lg:block"
    >
      <div className="panel-pink absolute inset-0 translate-x-4 translate-y-4 -rotate-[1.6deg]" />
    </div>
  );
}

const NUMBERS = [10, 20, 30, 40, 50, 60, 70, 80, 90];
const SHOWN = 92;

/** Ticks as stripes: a long one every 10%, a short one at each 5%. */
const TICKS: CSSProperties = {
  backgroundImage: [
    "repeating-linear-gradient(90deg, var(--teal) 0 2px, transparent 2px 10%)",
    "repeating-linear-gradient(90deg, transparent 0 5%, var(--teal) 5% calc(5% + 1.5px), transparent calc(5% + 1.5px) 10%)",
  ].join(","),
  backgroundSize: "100% 62%, 100% 36%",
  backgroundRepeat: "no-repeat",
  mixBlendMode: "var(--blend)" as "multiply",
};

/**
 * The match tape at desk scale across the foot of the cover: pink to 92, the rest of its
 * length bare paper between the teal rules. Pure decoration; the form never depends on it.
 */
export function BigTape() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-9 hidden h-14 lg:block"
    >
      <div
        className="absolute inset-y-0 right-[-2rem] isolate border-y-[2.5px] border-teal"
        // Starts where the page's content starts, however wide the window.
        style={{ left: "max(2.5rem, calc((100% - 85rem) / 2 + 2.5rem))" }}
      >
        <div
          className="ink-speckle absolute inset-y-0 left-0 bg-pink"
          style={{ width: `${SHOWN}%` }}
        />
        <div className="absolute inset-0" style={TICKS} />
        {NUMBERS.map((n) => (
          <span
            key={n}
            className="type-figure absolute bottom-1.5 -translate-x-1/2 text-[1.125rem] leading-none text-on-pink"
            style={{ left: `${n}%` }}
          >
            {n}
          </span>
        ))}
      </div>
    </div>
  );
}
