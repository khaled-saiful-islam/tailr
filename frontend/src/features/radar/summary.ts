import type { CompleteSettings, RadarOptions } from "./api";
import { WORK_MODE_LABEL } from "./labels";

/** "A", "A and B", "A, B and C". */
export function listWords(items: readonly string[], last = "and"): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} ${last} ${items.at(-1)}`;
}

/** The pieces of a one-sentence summary of what Tailr searches for. */
export interface SearchSummary {
  roles: string | null;
  where: string;
  pay: string;
}

/**
 * What Tailr looks for, in plain words: the job titles, where and how, and the lowest pay.
 * Places come back as their labels when the options have loaded.
 */
export function searchSummary(
  settings: CompleteSettings,
  options?: RadarOptions,
): SearchSummary {
  const label = (key: string) =>
    options?.places.find((p) => p.key === key)?.label ?? key;
  const where =
    settings.anywhere || settings.places.length === 0
      ? "anywhere in Malaysia"
      : `in ${listWords(settings.places.map(label))}`;
  const modes = settings.work_modes.length;
  const how =
    modes > 0 && modes < 3
      ? `, ${listWords(
          settings.work_modes.map((m) => WORK_MODE_LABEL[m].toLowerCase()),
          "or",
        )}`
      : "";
  return {
    roles: settings.roles.length ? listWords(settings.roles) : null,
    where: `${where}${how}`,
    pay: settings.salary_min
      ? `paying RM ${settings.salary_min.toLocaleString("en-MY")} a month or more`
      : "at any pay",
  };
}
