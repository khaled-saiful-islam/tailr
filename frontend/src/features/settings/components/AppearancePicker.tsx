import { Check, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useId, type KeyboardEvent, type MouseEvent } from "react";
import { originOf, type Origin, type ThemeChoice } from "@/app/appearance";
import { cn } from "@/lib/cn";
import { useAppearance } from "../useAppearance";

const THEMES: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Match my device", icon: Monitor },
];

/** Arrow keys move through a radio group and choose as they go, like native radios. */
function arrowTo<T>(
  event: KeyboardEvent<HTMLButtonElement>,
  values: readonly T[],
  index: number,
  choose: (value: T, origin: Origin) => void,
) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
    event.key
  ];
  if (!step) return;
  event.preventDefault();
  const nextIndex = (index + step + values.length) % values.length;
  const radios =
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
      "[role=radio]",
    );
  const next = radios?.[nextIndex];
  next?.focus();
  const box = next?.getBoundingClientRect();
  choose(
    values[nextIndex] as T,
    box
      ? { x: box.left + box.width / 2, y: box.top + box.height / 2 }
      : { x: 0, y: 0 },
  );
}

/**
 * The two stocks the zine prints on, fixed so each proof shows its own theme whichever
 * one is on screen. These mirror the paper and inks in inks.css (`pink` is the second
 * ink, fluoro pink: change it here too if the second ink changes).
 */
const STOCK = {
  light: {
    paper: "#f2f0ea",
    ink: "#211e1f",
    teal: "#00838a",
    pink: "#ff48b0",
    line: "#8c857d",
  },
  dark: {
    paper: "#1a1918",
    ink: "#eeeae2",
    teal: "#3cc2c0",
    pink: "#ff6fc2",
    line: "#77726b",
  },
} as const;

/** A small proof of a page on one stock: the teal rule, a headline, a pink swipe, lines. */
function Proof({ stock, clip }: { stock: keyof typeof STOCK; clip?: string }) {
  const c = STOCK[stock];
  return (
    <span
      aria-hidden
      className="absolute inset-0 flex flex-col gap-1.5 px-3 pt-2.5"
      style={{ background: c.paper, color: c.ink, clipPath: clip }}
    >
      <span className="block h-[3px]" style={{ background: c.teal }} />
      <span className="font-display text-[1.625rem] font-extrabold leading-none [font-stretch:75%]">
        Aa
      </span>
      <span
        className="block h-[5px] w-2/3 rounded-[1px]"
        style={{ background: c.pink }}
      />
      <span
        className="block h-[3px] w-5/6 rounded-[1px] opacity-60"
        style={{ background: c.line }}
      />
      <span
        className="block h-[3px] w-1/2 rounded-[1px] opacity-60"
        style={{ background: c.line }}
      />
    </span>
  );
}

/** Each choice's proof: light, dark, or both halves for "Match my device". */
function ThemeProof({ value }: { value: ThemeChoice }) {
  if (value === "system")
    return (
      <>
        <Proof stock="light" />
        <Proof stock="dark" clip="polygon(100% 0, 100% 100%, 0 100%)" />
      </>
    );
  return <Proof stock={value} />;
}

/**
 * Light, dark or the device's setting, as three printed proofs to pick from. Changes
 * apply at once and follow you to every device.
 */
export function AppearancePicker({ className }: { className?: string }) {
  const { choice, chooseTheme } = useAppearance();
  const group = useId();
  const themeLabel = `${group}-theme`;
  const click =
    <T,>(choose: (value: T, origin: Origin) => void, value: T) =>
    (event: MouseEvent<HTMLButtonElement>) =>
      choose(value, originOf(event));

  return (
    <div className={cn("flex flex-col gap-5", className)}>
      <div>
        <p id={themeLabel} className="type-label text-ink-2">
          Theme
        </p>
        <div
          role="radiogroup"
          aria-labelledby={themeLabel}
          className="mt-2.5 grid grid-cols-3 gap-3"
        >
          {THEMES.map((theme, index) => {
            const on = theme.value === choice;
            return (
              <button
                key={theme.value}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                onClick={click(chooseTheme, theme.value)}
                onKeyDown={(event) =>
                  arrowTo(
                    event,
                    THEMES.map((t) => t.value),
                    index,
                    chooseTheme,
                  )
                }
                className="press group flex flex-col gap-2 rounded-control text-left"
              >
                <span
                  className={cn(
                    "relative block aspect-[4/3] overflow-hidden rounded-doc outline transition-[outline-color,outline-offset]",
                    on
                      ? "outline-2 outline-offset-[3px] outline-ink"
                      : "outline-[1.5px] outline-offset-0 outline-line-strong group-hover:outline-ink-3",
                  )}
                >
                  <ThemeProof value={theme.value} />
                </span>
                <span
                  className={cn(
                    "flex items-start gap-1.5 text-[0.875rem] font-semibold leading-snug",
                    on ? "text-ink" : "text-ink-2 group-hover:text-ink",
                  )}
                >
                  {on ? (
                    <Check
                      className="mt-0.5 size-3.5 shrink-0 text-pink-deep"
                      strokeWidth={3}
                      aria-hidden
                    />
                  ) : (
                    <theme.icon
                      className="mt-0.5 size-3.5 shrink-0"
                      aria-hidden
                    />
                  )}
                  <span
                    className={cn(
                      on &&
                        "underline decoration-pink decoration-[3px] underline-offset-[0.3em]",
                    )}
                  >
                    {theme.label}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
