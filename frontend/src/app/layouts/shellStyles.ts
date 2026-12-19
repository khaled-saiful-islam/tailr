/** A round 44px tool in the top bar: bell, task tray, theme switch. */
export const shellIconButton =
  "relative grid size-11 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-teal-tint data-[state=open]:bg-teal-tint";

/** A popover or menu that floats over the page: a fresh sheet under a teal rule. */
export const shellSheet =
  "z-50 animate-pop overflow-hidden rounded-sheet border-[1.5px] border-ink bg-surface text-ink shadow-sheet";

/** The count printed on a tool when something new is waiting. */
export const shellBadge =
  "pointer-events-none absolute right-0.5 top-0.5 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-pink px-1 text-[0.6875rem] font-bold leading-none text-on-pink";
