import type { YearMonth } from "../../types";

/** The years an item covers, printed in the margin like a ledger: "2023" over "to now". */
export interface ItemWhen {
  from: string;
  to?: string;
}

/** The margin years for a span of months: "2023" to "now", or one year when it's all one. */
export function yearsOf(
  start: YearMonth | null,
  end: YearMonth | null,
  current = false,
): ItemWhen | null {
  const from = start?.year ?? (current ? null : end?.year);
  if (!from) return null;
  if (current) return { from: String(from), to: "now" };
  if (end && end.year !== from)
    return { from: String(from), to: String(end.year) };
  return { from: String(from) };
}
