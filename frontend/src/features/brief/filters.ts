import type { MatchStatus } from "./api";

export type Tab = "all" | MatchStatus;

/** The three filters; hidden jobs are reached from a quiet link under the list. */
export const FILTERS: { key: Tab; label: string; empty: string }[] = [
  { key: "all", label: "All", empty: "" },
  {
    key: "new",
    label: "New",
    empty: "Nothing new. You've looked at every job.",
  },
  {
    key: "saved",
    label: "Saved",
    empty: "Save jobs you like and they'll wait for you here.",
  },
];
