/** How Home words each thing that needs you: its stamp, its line and its one action. Pure. */
import type { Need, NeedKind } from "@/features/tracker/next";
import { STAGE_LABEL } from "@/features/tracker/stages";
import { comingDay, dayAt, longDay, pastDay, shortDay } from "./when";

/** "A and B", "A, B and C". */
export function listWords(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** The one action each kind of need offers. */
export const NEED_ACTION: Record<NeedKind, string> = {
  soon: "Prepare",
  follow_up: "Draft a note",
  send: "Check and send",
  outcome: "Add an update",
  date: "Add the date",
};

/** What a rubber stamp beside a need says: a small line and a bold one. */
export interface Stamp {
  small: string;
  bold: string;
  /** Pressed on the pink pad: the most pressing things. */
  pink: boolean;
  /** The bold line prints first ("Ready / to send"). */
  boldFirst: boolean;
}

/** "Technical interview" → "technical interview"; leaves "AWS call" alone. */
function lowerFirst(text: string): string {
  return /^[A-Z][a-z]/.test(text)
    ? `${text.charAt(0).toLowerCase()}${text.slice(1)}`
    : text;
}

const capital = (text: string) =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const SITES: Record<string, string> = {
  linkedin: "LinkedIn",
  jooble: "Jooble",
  jobstreet: "JobStreet",
};

export function needStamp(need: Need, now = new Date()): Stamp {
  const { app } = need;
  const at = app.next_step_at;
  switch (need.kind) {
    case "send":
      return { small: "to send", bold: "Ready", pink: true, boldFirst: true };
    case "soon":
      return {
        small: at ? capital(comingDay(at, now)) : "Coming",
        bold: at ? shortDay(at) : "Soon",
        pink: true,
        boldFirst: false,
      };
    case "follow_up":
      return {
        small: "Applied",
        bold: shortDay(app.applied_at ?? app.stage_changed_at),
        pink: false,
        boldFirst: false,
      };
    case "outcome":
      return {
        small: STAGE_LABEL[app.stage],
        bold: at ? shortDay(at) : "Done",
        pink: false,
        boldFirst: false,
      };
    case "date":
      return {
        small: "Interview",
        bold: "No date",
        pink: false,
        boldFirst: false,
      };
  }
}

/** The line under a need's title: the job, what happened, and what Tailr can do. */
export function needDetail(need: Need, now = new Date()): string {
  const { app } = need;
  const title = app.job.title;
  switch (need.kind) {
    case "follow_up":
      return `${title}. No reply since you applied on ${longDay(app.applied_at ?? app.stage_changed_at)}. Tailr can draft a short note.`;
    case "outcome":
      return `Your ${lowerFirst(app.next_step ?? "interview")} for ${title} was on ${pastDay(app.next_step_at ?? app.stage_changed_at, now)}. Tell Tailr what happened.`;
    case "send": {
      const score = app.score === null ? "" : `, ${app.score}% match`;
      const site = SITES[app.job.source] ?? "the job site";
      return `${title}${score}. Your CV and cover letter are ready. Check them, apply on ${site}, then tell Tailr.`;
    }
    case "soon":
      return `${title}. ${app.next_step_at ? `${capital(dayAt(app.next_step_at, now))}. ` : ""}Tailr reminds you the day before.`;
    case "date":
      return `${title}. Add the date so Tailr can remind you the day before.`;
  }
}

const COUNT_WORDS = [
  "no",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
];
const countWord = (n: number) => COUNT_WORDS[n] ?? String(n);

function soonPart(needs: Need[], now: Date): string | null {
  const [first] = needs;
  if (!first) return null;
  if (needs.length > 1)
    return `${countWord(needs.length)} interviews or calls are coming up`;
  const what = lowerFirst(first.app.next_step ?? "interview");
  const when = first.app.next_step_at
    ? ` is ${dayAt(first.app.next_step_at, now)}`
    : " is coming up";
  return `your ${what} with ${first.app.job.company}${when}`;
}

/**
 * The line under "3 things need you today": "Your Teratai Bank application is ready to
 * send, and two applications need a quick update from you."
 */
export function needsSummary(needs: Need[], now = new Date()): string {
  const of = (kind: NeedKind) => needs.filter((need) => need.kind === kind);
  const sends = of("send");
  const updates = needs.length - sends.length - of("soon").length;
  const parts = [
    soonPart(of("soon"), now),
    sends.length === 1
      ? `your ${sends[0]!.app.job.company} application is ready to send`
      : sends.length > 1
        ? `${countWord(sends.length)} applications are ready to send`
        : null,
    updates === 1
      ? "one application needs a quick update from you"
      : updates > 1
        ? `${countWord(updates)} applications need a quick update from you`
        : null,
  ].filter((part): part is string => Boolean(part));
  const sentence =
    parts.length <= 2
      ? parts.join(", and ")
      : `${parts.slice(0, -1).join(", ")}, and ${parts.at(-1)}`;
  return `${capital(sentence)}.`;
}
