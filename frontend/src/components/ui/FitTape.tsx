import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { useEffect } from "react";
import { cn } from "@/lib/cn";
import { fitLabel, fitLevel, type FitLevel } from "./fit";

const levelText: Record<FitLevel, string> = {
  strong: "text-fit-strong",
  good: "text-fit-good",
  stretch: "text-fit-stretch",
  low: "text-fit-low",
};

interface FitTapeProps {
  score: number;
  /** "row" is a bare full-width tape with no figure, for lists that print the % themselves. */
  size?: "sm" | "md" | "lg" | "row";
  /** Animate the tape measuring out to the score when it mounts or changes. */
  animated?: boolean;
  showLabel?: boolean;
  /** Replace the fit band wording, e.g. for profile strength. */
  label?: string;
  /** What the number measures, for screen readers. Defaults to a match score. */
  measure?: string;
  className?: string;
}

/** Nominal drawing sizes; "row" and "lg" stretch to their container's width. */
const geometry = {
  sm: { width: 96, height: 12, figure: "text-[1.0625rem]" },
  md: { width: 168, height: 14, figure: "text-[1.5rem]" },
  lg: { width: 400, height: 18, figure: "text-[2.75rem]" },
  row: { width: 400, height: 16, figure: "" },
} as const;

/**
 * The match tape, printed: a strip between two teal rules, filled in fluoro pink up to
 * the score, with teal ticks overprinting the pink into navy. Tailr shows every match
 * this way, so a glance reads like a measure.
 */
export function FitTape({
  score,
  size = "md",
  animated = false,
  showLabel = false,
  label,
  measure = "percent match",
  className,
}: FitTapeProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const reduce = useReducedMotion();
  const { width, height, figure } = geometry[size];
  const stretch = size === "lg" || size === "row";
  const level = fitLevel(clamped);
  const text = label ?? fitLabel[level];
  // A match score reads "86% match"; a custom label (profile completeness) keeps its own words.
  const spoken = label
    ? `${text}: ${clamped} ${measure}`
    : `${clamped}% match, ${text.toLowerCase()}`;

  const progress = useMotionValue(animated && !reduce ? 0 : clamped);
  const fillWidth = useTransform(progress, (v) => (v / 100) * width);
  const shown = useTransform(progress, (v) => `${Math.round(v)}%`);

  useEffect(() => {
    if (!animated || reduce) {
      progress.set(clamped);
      return;
    }
    const controls = animate(progress, clamped, {
      duration: 1.1,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => controls.stop();
  }, [animated, reduce, clamped, progress]);

  return (
    <div
      className={cn(
        "inline-flex items-center gap-3",
        size === "lg" && "flex w-full flex-col items-stretch gap-2",
        size === "row" && "flex w-full",
        className,
      )}
      role="img"
      aria-label={spoken}
    >
      {size === "lg" && (
        <div className="flex items-end justify-between gap-3">
          <span
            className={cn(
              "type-label whitespace-nowrap pb-1 text-[0.875rem]",
              levelText[level],
            )}
          >
            {text}
          </span>
          <motion.span
            className={cn("type-figure leading-[0.8] text-ink", figure)}
          >
            {shown}
          </motion.span>
        </div>
      )}
      <svg
        width={stretch ? "100%" : width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="block shrink-0 overflow-visible"
        style={{ isolation: "isolate" }}
      >
        {/* The measured part: pink ink, slightly speckled where it didn't take. */}
        <motion.rect
          x="0"
          y="0"
          height={height}
          width={fillWidth}
          className="fill-tape"
          filter="url(#speckle)"
        />
        {/* Teal ticks print over the pink: navy where they cross. */}
        <g
          className="stroke-teal"
          style={{ mixBlendMode: "var(--blend)" as "multiply" }}
        >
          <Ticks width={width} height={height} />
          <line
            x1="0"
            x2={width}
            y1="0.875"
            y2="0.875"
            strokeWidth="1.75"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1="0"
            x2={width}
            y1={height - 0.875}
            y2={height - 0.875}
            strokeWidth="1.75"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      </svg>
      {size !== "lg" && size !== "row" && (
        <span className="flex items-baseline gap-2">
          <motion.span
            className={cn("type-figure leading-none text-ink", figure)}
          >
            {shown}
          </motion.span>
          {showLabel ? (
            <span
              className={cn("type-label whitespace-nowrap", levelText[level])}
            >
              {text}
            </span>
          ) : (
            !label && <span className="text-[0.8125rem] text-ink-3">match</span>
          )}
        </span>
      )}
    </div>
  );
}

const MAJOR = Array.from({ length: 11 }, (_, i) => i * 10);
const MINOR = Array.from({ length: 10 }, (_, i) => i * 10 + 5);

/** A long tick every 10%, a short one between. */
function Ticks({ width, height }: { width: number; height: number }) {
  const at = (t: number) => Math.min(width - 0.875, (t / 100) * width + 0.875);
  return (
    <>
      {MAJOR.map((t) => (
        <line
          key={t}
          x1={at(t)}
          x2={at(t)}
          y1={0}
          y2={height * 0.72}
          strokeWidth="1.75"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {MINOR.map((t) => (
        <line
          key={t}
          x1={at(t)}
          x2={at(t)}
          y1={0}
          y2={height * 0.42}
          strokeWidth="1.25"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </>
  );
}
