import { Check, X } from "lucide-react";
import { Slider as RadixSlider } from "radix-ui";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { inputClass } from "./styles";

interface Option<T extends string | number> {
  value: T;
  label: string;
  hint?: string;
}

/**
 * Round chips for picking several options (or one, with `single`). A picked chip prints
 * solid black; the check makes the state clear without colour.
 */
export function ToggleChips<T extends string | number>({
  options,
  value,
  onChange,
  single = false,
  label,
}: {
  options: Option<T>[];
  value: T[];
  onChange: (value: T[]) => void;
  single?: boolean;
  label: string;
}) {
  const toggle = (option: T) => {
    if (single) return onChange([option]);
    onChange(
      value.includes(option)
        ? value.filter((v) => v !== option)
        : [...value, option],
    );
  };
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = value.includes(option.value);
        return (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={on}
            title={option.hint}
            onClick={() => toggle(option.value)}
            className={cn(
              "flex min-h-10 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 py-1.5 text-left text-[0.875rem] font-semibold transition-[background-color,border-color,color] duration-150",
              on
                ? "border-ink bg-ink text-canvas"
                : "border-ink-3 text-ink hover:bg-pink-tint",
            )}
          >
            {on && (
              <Check
                className="size-3.5 shrink-0"
                strokeWidth={3}
                aria-hidden
              />
            )}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Type a value and press Enter (or comma) to add it as a chip. */
export function ChipInput({
  label,
  value,
  onChange,
  placeholder,
  max = 20,
  hint,
  hideLabel = false,
}: {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  max?: number;
  hint?: ReactNode;
  /** Hide the label visually (screen readers still hear it), e.g. under a heading that says the same. */
  hideLabel?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const id = useId();

  const add = (raw: string) => {
    const known = new Set(value.map((v) => v.toLowerCase()));
    const fresh = raw
      .split(",")
      .map((v) => v.trim())
      .filter((v) => v && !known.has(v.toLowerCase()));
    if (fresh.length) onChange([...value, ...fresh].slice(0, max));
    setDraft("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if ((event.key === "Enter" || event.key === ",") && draft.trim()) {
      event.preventDefault();
      add(draft);
    } else if (event.key === "Backspace" && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={cn("type-label", hideLabel && "sr-only")}>
        {label}
      </label>
      <div
        className={cn(
          inputClass,
          "flex min-h-11 flex-wrap items-center gap-1.5 px-2 py-1.5 focus-within:border-focus focus-within:shadow-[0_0_0_1.5px_var(--focus)]",
        )}
      >
        {value.map((item) => (
          <span
            key={item}
            className="flex items-center gap-1 rounded-[2px] py-0.5 pl-2.5 pr-0.5 text-[0.875rem] font-semibold shadow-[inset_0_0_0_1.25px_var(--ink-3)]"
          >
            {item}
            <button
              type="button"
              onClick={() => onChange(value.filter((v) => v !== item))}
              aria-label={`Remove ${item}`}
              className="grid size-6 place-items-center rounded-full text-ink-2 hover:bg-pin-soft hover:text-pin"
            >
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => draft.trim() && add(draft)}
          placeholder={value.length ? "" : placeholder}
          disabled={value.length >= max}
          className="min-w-[8rem] flex-1 bg-transparent px-1.5 py-1 text-[0.9375rem] outline-none placeholder:text-ink-3"
        />
      </div>
      {hint ? <p className="text-[0.8125rem] text-ink-3">{hint}</p> : null}
    </div>
  );
}

/** A single-value slider with the value shown beside its label. */
export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format: (value: number) => string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="type-label">{label}</span>
        <span className="type-figure text-[1.0625rem]">{format(value)}</span>
      </div>
      <RadixSlider.Root
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([next]) => next !== undefined && onChange(next)}
        className="relative flex h-6 touch-none select-none items-center"
        aria-label={label}
      >
        <RadixSlider.Track className="relative h-2.5 grow overflow-hidden border-y-[1.5px] border-teal">
          <RadixSlider.Range className="absolute h-full bg-tape" />
        </RadixSlider.Track>
        <RadixSlider.Thumb
          aria-valuetext={format(value)}
          className="block h-7 w-3.5 rounded-[2px] border-2 border-ink bg-surface"
        />
      </RadixSlider.Root>
    </div>
  );
}

/** One of a few options, side by side. Arrow keys move between them. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "md",
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  size?: "sm" | "md";
}) {
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    const next = options[(index + step + options.length) % options.length];
    if (!next) return;
    onChange(next.value);
    const radios =
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
        "[role=radio]",
      );
    radios?.[options.indexOf(next)]?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex flex-wrap gap-1.5"
    >
      {options.map((option, index) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            title={option.hint}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => move(event, index)}
            className={cn(
              "rounded-[3px] font-semibold transition-[background-color,color,box-shadow] duration-150",
              size === "sm"
                ? "min-h-9 px-3 text-[0.8125rem]"
                : "min-h-10 px-3.5 text-[0.875rem]",
              // The pick prints solid teal, the same ink as a primary button, so it reads
              // at once; the others are black outlines.
              on
                ? "bg-teal-deep text-on-deep hover:bg-over"
                : "text-ink shadow-[inset_0_0_0_1.75px_var(--ink)] hover:bg-pink-tint",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
