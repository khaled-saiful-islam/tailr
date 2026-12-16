import { motion, type HTMLMotionProps } from "motion/react";

export const EASE = [0.22, 1, 0.36, 1] as const;

interface RevealProps extends HTMLMotionProps<"div"> {
  /** Kept for callers; content no longer waits. */
  delay?: number;
  /** Kept for callers; content no longer rises. */
  rise?: number;
}

/**
 * A block that used to fade and rise into view. In the folder language only three moments
 * move (the stamp, the tab slide and the hue band), so content shows at once. The API stays,
 * so callers need no change.
 */
export function Reveal({ delay: _delay, rise: _rise, ...props }: RevealProps) {
  return <motion.div {...props} />;
}
