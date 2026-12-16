import type { CSSProperties } from "react";
import { tabVars, type AreaHue } from "@/app/nav";
import { sentStamp } from "@/features/tracker/dates";

/** The roughened ink edge the date stamp uses (the app shell defines its own copy). */
export function StampInk() {
  return (
    <svg aria-hidden className="absolute size-0">
      <filter id="stamp-ink">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.9"
          numOctaves="2"
          seed="7"
        />
        <feDisplacementMap in="SourceGraphic" scale="2" />
      </filter>
    </svg>
  );
}

/** Tick marks drawn as stripes: a hairline every 1%, a longer one every 10%. */
const TICKS: CSSProperties = {
  backgroundImage: [
    "repeating-linear-gradient(90deg, var(--tape-ink) 0 1.5px, transparent 1.5px 10%)",
    "repeating-linear-gradient(90deg, var(--tape-ink) 0 1px, transparent 1px 1%)",
  ].join(","),
  backgroundSize: "100% 52%, 100% 26%",
  backgroundRepeat: "no-repeat",
};

/** A short length of tape under a word: the headline's "fit" is measured. */
function TapeUnder({ children }: { children: string }) {
  return (
    <span className="relative inline-block">
      {children}
      <span
        aria-hidden
        className="absolute inset-x-[0.02em] -bottom-[0.06em] h-[0.15em] rounded-[2px] bg-tape"
        style={TICKS}
      />
    </span>
  );
}

const STEPS: { n: string; word: string; line: string; hue: AreaHue }[] = [
  {
    n: "01",
    word: "Find",
    line: "Every morning Tailr searches LinkedIn and JobStreet for you.",
    hue: "jobs",
  },
  {
    n: "02",
    word: "Measure",
    line: "Each job is measured against your CV, so the best fit comes first.",
    hue: "home",
  },
  {
    n: "03",
    word: "Write",
    line: "Pick one: your CV and cover letter, from your real experience. You send it.",
    hue: "apps",
  },
];

/**
 * The folder cover's poster: Tailr's promise (PRODUCT.md) at poster scale, with "fit"
 * measured by the tape, then the three things Tailr does, each tabbed in its area's hue.
 */
export function Poster() {
  return (
    <div className="text-rail-ink">
      <p
        className="font-[800] leading-[0.86] tracking-[-0.025em] [font-stretch:70%]"
        style={{ fontSize: "clamp(2.75rem, 1rem + 4.4vw, 6rem)" }}
      >
        Jobs that
        <br />
        <TapeUnder>fit</TapeUnder> you.
      </p>
      <p
        className="mt-4 max-w-[24ch] font-[700] leading-[1.05] text-rail-ink-2 [font-stretch:74%] lg:mt-5"
        style={{ fontSize: "clamp(1.25rem, 0.9rem + 0.9vw, 1.875rem)" }}
      >
        And an application written for each.
      </p>
      <ol className="mt-10 hidden max-w-[46rem] grid-cols-3 gap-6 md:grid xl:mt-12">
        {STEPS.map((step) => (
          <li
            key={step.n}
            style={tabVars(step.hue)}
            className="border-t border-rail-ink/20 pt-4"
          >
            <span className="index-tab type-tab">
              <span className="type-figure">{step.n}</span> {step.word}
            </span>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-rail-ink-2">
              {step.line}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

const DAY_MS = 86_400_000;

/**
 * Two application slips tucked behind the form, as in a folder: one being prepared, one
 * stamped as sent. Decoration only: no names or employers, nothing to mistake for data.
 */
export function Slips() {
  const stamp = sentStamp(new Date(Date.now() - 3 * DAY_MS).toISOString());
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 hidden lg:block"
    >
      <div className="absolute -top-[5rem] left-[44%] right-[-0.75rem] h-40 -rotate-[2.5deg] rounded-[10px] bg-surface-3 shadow-[0_18px_40px_-24px_rgb(6_10_18/0.7)]">
        <span
          data-stage="preparing"
          className="index-tab type-tab absolute left-4 top-3"
        >
          Preparing
        </span>
      </div>
      <div className="absolute -top-[2.75rem] left-[52%] right-[-1.5rem] h-40 rotate-[3deg] rounded-[10px] bg-surface-2 shadow-[0_18px_40px_-24px_rgb(6_10_18/0.7)]">
        <span
          data-stage="applied"
          className="index-tab type-tab absolute left-4 top-3"
        >
          Applied
        </span>
        <span className="date-stamp absolute right-5 top-2 text-[0.875rem]">
          {stamp}
        </span>
      </div>
    </div>
  );
}

const NUMBERS = [10, 20, 30, 40, 50, 60, 70, 80, 90];
const SHOWN = 92;

/**
 * The tape at desk scale, across the foot of the cover: measured out to 92, the rest
 * of its length a quiet track. Pure decoration; the form never depends on it.
 */
export function BigTape() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-9 hidden h-[4.25rem] lg:block"
    >
      <div
        className="absolute inset-y-0 right-[-2rem]"
        // Starts where the page's content starts, however wide the window.
        style={{ left: "max(2.5rem, calc((100% - 76rem) / 2 + 4rem))" }}
      >
        <div className="absolute inset-0 rounded-[3px] bg-tape" style={TICKS} />
        {/* Past the measure, the tape goes quiet: same ticks, under the cover's blue. */}
        <div
          className="absolute inset-y-0 right-0 bg-rail-2/85"
          style={{ left: `${SHOWN}%` }}
        />
        {NUMBERS.map((n) => (
          <span
            key={n}
            className="type-figure absolute bottom-2 -translate-x-1/2 text-[1.0625rem] leading-none text-tape-ink"
            style={{ left: `${n}%` }}
          >
            {n}
          </span>
        ))}
        <span
          className="absolute -bottom-2 -top-5 w-[3px] -translate-x-1/2 rounded-full bg-rail-ink"
          style={{ left: `${SHOWN}%` }}
        />
      </div>
    </div>
  );
}
