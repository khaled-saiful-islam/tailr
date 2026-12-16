import { motion, type HTMLMotionProps } from "motion/react";

type ListTag = "ul" | "ol" | "div";

interface StaggerProps extends HTMLMotionProps<"div"> {
  as?: ListTag;
  /** Kept for callers; items no longer arrive one by one. */
  gap?: number;
  /** Kept for callers; items no longer wait to scroll into view. */
  inView?: boolean;
}

/**
 * A list whose items used to arrive one after another. Items now show at once (only the
 * stamp, the tab slide and the hue band move); wrap each child in `StaggerItem` as before.
 */
export function Stagger({
  as = "div",
  gap: _gap,
  inView: _inView,
  ...props
}: StaggerProps) {
  const Tag = motion[as] as typeof motion.div;
  return <Tag {...props} />;
}

type ItemTag = "li" | "div";

export function StaggerItem({
  as = "div",
  ...props
}: HTMLMotionProps<"div"> & { as?: ItemTag }) {
  const Tag = motion[as] as typeof motion.div;
  return <Tag {...props} />;
}
