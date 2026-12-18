import type { PieceKind } from "./types";

/** What Tailr does while it writes, in the order the work runs. */
export const STEPS: Record<PieceKind, string[]> = {
  explainer: [
    "Reading the post",
    "Writing your explainer",
    "Checking it against the source",
  ],
  lab: [
    "Reading the post and the official docs",
    "Writing your lab",
    "Checking every step against the sources",
  ],
};

/** Which step the work is on, from the stage its background task reports. */
export function stepOf(stage: string | null | undefined): number {
  if (!stage) return 0;
  if (/^(writing|fixing)/i.test(stage)) return 1;
  if (/^checking/i.test(stage)) return 2;
  return 0;
}
