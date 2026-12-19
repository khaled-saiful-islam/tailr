/** What Tailr does while it writes an explainer, in the order the work runs. */
export const STEPS = [
  "Reading the post",
  "Writing the gist, an example and the key points",
  "Checking every line against the sources",
];

/** Which step the work is on, from the stage its background task reports. */
export function stepOf(stage: string | null | undefined): number {
  if (!stage) return 0;
  if (/^(writing|fixing)/i.test(stage)) return 1;
  if (/^checking/i.test(stage)) return 2;
  return 0;
}
