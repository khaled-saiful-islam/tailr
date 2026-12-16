import { cn } from "@/lib/cn";
import type { Language, Tone } from "../api";
import { LANGUAGE_OPTIONS, TONE_OPTIONS } from "../options";

interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  hint: string;
}

/**
 * A compact row of radio buttons drawn as one segmented control: the pick fills with the
 * primary colour, like a primary button. Native radios keep the keyboard and the labels
 * clickable.
 */
function ChoiceRow<T extends string>({
  name,
  legend,
  options,
  value,
  disabled,
  onChange,
}: {
  name: string;
  legend: string;
  options: ChoiceOption<T>[];
  value: T;
  disabled: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset
      disabled={disabled}
      className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5"
    >
      <legend className="sr-only">{legend}</legend>
      <span aria-hidden className="type-label text-ink-2">
        {legend}
      </span>
      <span className="inline-flex flex-wrap gap-0.5 rounded-control border-[1.5px] border-line-strong bg-surface p-0.5">
        {options.map((option) => (
          <label
            key={option.value}
            title={option.hint}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center rounded-[6px] px-3.5 text-[0.875rem] font-semibold transition-colors duration-150",
              "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-chalk",
              "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60",
              value === option.value
                ? "bg-primary text-primary-ink"
                : "text-ink-2 hover:bg-surface-2 hover:text-ink",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            <span>{option.label}</span>
          </label>
        ))}
      </span>
    </fieldset>
  );
}

export function LanguageChoice({
  value,
  disabled,
  onChange,
}: {
  value: Language;
  disabled: boolean;
  onChange: (value: Language) => void;
}) {
  return (
    <ChoiceRow
      name="language"
      legend="Language"
      options={LANGUAGE_OPTIONS}
      value={value}
      disabled={disabled}
      onChange={onChange}
    />
  );
}

export function ToneChoice({
  value,
  disabled,
  onChange,
}: {
  value: Tone;
  disabled: boolean;
  onChange: (value: Tone) => void;
}) {
  return (
    <ChoiceRow
      name="tone"
      legend="Tone"
      options={TONE_OPTIONS}
      value={value}
      disabled={disabled}
      onChange={onChange}
    />
  );
}

/** What the picked tone sounds like, in one line. */
export function ToneSample({ tone }: { tone: Tone }) {
  const option = TONE_OPTIONS.find((o) => o.value === tone);
  if (!option) return null;
  return (
    <p className="text-[0.875rem] text-ink-2">
      <span className="font-semibold text-ink">{option.label}:</span>{" "}
      {option.hint}.{" "}
      <span className="text-ink-2">
        <span className="sr-only">For example: </span>“{option.sample}”
      </span>
    </p>
  );
}
