/** The chat page's words that depend on data. */
import { nextEditionLabel } from "../words";
import type { ChatSource, ChatStep } from "./types";

export const FAILED = "This answer didn't finish. Ask again.";

/** "Reading the post", "Searching the web for "x"" (then "Searched…"), "Reading mistral.ai". */
export function stepText(step: ChatStep): string {
  if (step.kind === "search")
    return `${step.done ? "Searched" : "Searching"} the web for "${step.label}"`;
  if (step.kind === "read") return `Reading ${step.label}`;
  return step.label;
}

/** The folded steps: "Answered from the post", "Used the post and 2 web pages". */
export function usedLine(sources: ChatSource[]): string {
  const pages = sources.filter((source) => source.number > 1).length;
  if (pages === 0) return "Answered from the post";
  return `Used the post and ${pages} web ${pages === 1 ? "page" : "pages"}`;
}

/** "3:00 pm" or "tomorrow 8:00 am", for when asking opens again. */
export function resetLabel(
  iso: string | null,
  now = new Date(),
): string | null {
  const label = nextEditionLabel(iso, now);
  return label ? label.replace(/^today /, "") : null;
}

export function hintLine(
  left: number,
  resetAt: string | null,
  now = new Date(),
): string {
  if (left <= 0) {
    const at = resetLabel(resetAt, now);
    return at
      ? `You've asked today's questions. You can ask more from ${at}.`
      : "You've asked today's questions. You can ask more within 24 hours.";
  }
  const count = left === 1 ? "1 question" : `${left} questions`;
  return `Answers come from the post and the web, with links. ${count} left today.`;
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** When a chat was last asked in: "today at 16:30", "yesterday" or "16 Dec". */
export function chatWhen(iso: string, now = new Date()): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(at, now))
    return `today at ${new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(at)}`;
  if (sameDay(at, yesterday)) return "yesterday";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  }).format(at);
}
