/** Shared class strings for form controls. */

/** The ring a focused field prints: its edge turns overprint navy and thickens. */
export const fieldFocus =
  "focus:outline-none focus:border-focus focus:shadow-[0_0_0_1.5px_var(--focus)]";

/** A field: a fresh sheet with a 1.5px printed edge (3:1 on the paper). */
export const inputClass = `w-full rounded-[3px] border-[1.5px] border-line-strong bg-surface text-[0.9375rem] text-ink placeholder:text-ink-3 transition-[border-color,box-shadow] duration-150 hover:border-ink-3 ${fieldFocus} disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-ink-3 disabled:hover:border-line-strong`;
