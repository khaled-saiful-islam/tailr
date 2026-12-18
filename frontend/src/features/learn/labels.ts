import {
  BadgeCheck,
  Flame,
  Lightbulb,
  Rocket,
  Telescope,
  type LucideIcon,
} from "lucide-react";
import type { Label, Post } from "./types";
import { LABEL_ORDER } from "./words";

/** Each label has a drawn sign as well as a colour, so colour is never the only cue. */
export const LABEL_ICONS: Record<Label, LucideIcon> = {
  just_released: Rocket,
  hot: Flame,
  cutting_edge: Telescope,
  becoming_standard: BadgeCheck,
  worth_learning: Lightbulb,
};

/** How many of today's posts carry each label, in the order labels are listed. */
export function labelCounts(posts: Post[]): [Label, number][] {
  return LABEL_ORDER.map(
    (label) =>
      [label, posts.filter((post) => post.label === label).length] as [
        Label,
        number,
      ],
  ).filter(([, count]) => count > 0);
}
