import type { Schemas } from "@/lib/api/client";

export type Stage = Schemas["Stage"];

/** The way forward, left to right. "Not successful" sits apart from it. */
export const PATH: Stage[] = [
  "saved",
  "preparing",
  "applied",
  "interview",
  "offer",
];
export const STAGES: Stage[] = [...PATH, "rejected"];

export const STAGE_LABEL: Record<Stage, string> = {
  saved: "Saved",
  preparing: "Preparing",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Not successful",
};

/** What each column holds, in a few words under its name. */
export const STAGE_MEANING: Record<Stage, string> = {
  saved: "Jobs you might apply to",
  preparing: "Your CV and cover letter, being written or checked",
  applied: "Sent. Waiting to hear back",
  interview: "You're talking to them",
  offer: "They want you",
  rejected: "Not this time",
};

/** What an empty column is for, and how a job gets there. */
export const STAGE_HINT: Record<Stage, string> = {
  saved: "Jobs you liked. Prepare an application when you're ready.",
  preparing: "Your application is being written, or ready to send.",
  applied: "Sent. Tailr reminds you to follow up after a week.",
  interview: "Talking to them. Add the date of your next step.",
  offer: "They want you.",
  rejected: "They said no this time. Every no is practice.",
};

/** The ink a stage prints in (data-stage in inks.css); "Not successful" prints as closed. */
export type StageInk = Exclude<Stage, "rejected"> | "closed";

export function inkOf(stage: Stage): StageInk {
  return stage === "rejected" ? "closed" : stage;
}

export function isStage(value: string | null): value is Stage {
  return value !== null && (STAGES as string[]).includes(value);
}

/** How far along the path a stage is; "not this time" is off the path (-1). */
export function step(stage: Stage): number {
  return PATH.indexOf(stage);
}

/** The one step forward from each stage, worded for the button that takes it. */
export const NEXT_MOVE: Partial<Record<Stage, { to: Stage; label: string }>> = {
  saved: { to: "preparing", label: "Start preparing" },
  preparing: { to: "applied", label: "Mark as sent" },
  applied: { to: "interview", label: "Got an interview" },
  interview: { to: "offer", label: "Got an offer" },
};

/** Reaching Applied from before it is sending the application: that's when the stamp lands. */
export function isSending(from: Stage, to: Stage): boolean {
  return to === "applied" && (from === "saved" || from === "preparing");
}
