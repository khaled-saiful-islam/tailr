import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Field } from "@/components/ui/Field";
import { IconButton, Select } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { monthNames, type YearMonth } from "../../types";
import type { ItemWhen } from "./when";

/** A text input bound to a nullable string. */
export function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  className,
  autoComplete,
  required,
}: {
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  className?: string;
  autoComplete?: string;
  required?: boolean;
}) {
  const showRequired = required && !(value ?? "").trim();
  return (
    <Field
      label={label}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      type={type}
      className={className}
      autoComplete={autoComplete ?? "off"}
      hint={showRequired ? "Required before this item is saved." : undefined}
    />
  );
}

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from(
  { length: CURRENT_YEAR + 2 - 1960 },
  (_, i) => CURRENT_YEAR + 1 - i,
);

/** Month and year, either optional. A year alone is fine. */
export function MonthField({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: YearMonth | null;
  onChange: (value: YearMonth | null) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5" disabled={disabled}>
      <legend className="type-label mb-1.5 text-ink">{label}</legend>
      <div className="grid grid-cols-[1fr_1.1fr] gap-2">
        <Select
          id={`${id}-month`}
          aria-label={`${label} month`}
          value={value?.month ?? ""}
          disabled={disabled || !value}
          onChange={(event) =>
            value &&
            onChange({
              ...value,
              month: event.target.value ? Number(event.target.value) : null,
            })
          }
        >
          <option value="">Month</option>
          {monthNames.map((name, index) => (
            <option key={name} value={index + 1}>
              {name}
            </option>
          ))}
        </Select>
        <Select
          id={`${id}-year`}
          aria-label={`${label} year`}
          value={value?.year ?? ""}
          disabled={disabled}
          onChange={(event) =>
            onChange(
              event.target.value
                ? {
                    year: Number(event.target.value),
                    month: value?.month ?? null,
                  }
                : null,
            )
          }
        >
          <option value="">Year</option>
          {YEARS.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </Select>
      </div>
    </fieldset>
  );
}

/**
 * One fact in a list (a role, a degree, a project): a row on a dotted rule, its years in
 * the margin, that you click to open. Move and delete sit at the end. Opening it shows
 * the fields underneath.
 */
export function ItemCard({
  title,
  subtitle,
  when,
  tags,
  defaultOpen = false,
  onMoveUp,
  onMoveDown,
  onRemove,
  removeLabel,
  children,
}: {
  title: string;
  subtitle?: string;
  when?: ItemWhen | null;
  /** Small printed tags under the title: counts, and what needs a look. */
  tags?: ReactNode;
  defaultOpen?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onRemove: () => void;
  removeLabel: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <div className="rule-dots">
      <div className="flex items-start gap-1 py-3 sm:gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={bodyId}
          className="group flex min-w-0 flex-1 items-start gap-3 rounded-control py-1 text-left sm:gap-5"
        >
          {when !== undefined && (
            <span className="w-[3.75rem] shrink-0 pt-0.5 sm:w-[5rem]">
              {when ? (
                <>
                  <span className="type-figure block text-[1.375rem] leading-none text-teal-deep sm:text-[1.625rem]">
                    {when.from}
                  </span>
                  {when.to && (
                    <span className="mt-1 block text-[0.8125rem] font-semibold text-ink-2">
                      to {when.to}
                    </span>
                  )}
                </>
              ) : (
                <span className="block pt-1 text-[0.8125rem] text-ink-3">
                  No dates
                </span>
              )}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                "block text-[1.0625rem] font-semibold leading-snug decoration-pink decoration-2 underline-offset-[0.25em] group-hover:underline",
                !title && "text-ink-3",
              )}
            >
              {title || "Untitled"}
            </span>
            {subtitle && (
              <span className="mt-0.5 block text-[0.9375rem] text-ink-2">
                {subtitle}
              </span>
            )}
            {tags && (
              <span className="mt-2 flex flex-wrap items-center gap-1.5">
                {tags}
              </span>
            )}
          </span>
          <span className="mt-0.5 hidden shrink-0 items-center gap-1 text-[0.875rem] font-semibold text-teal-deep sm:inline-flex">
            {open ? "Close" : "Edit"}
            <ChevronDown
              className={cn(
                "size-4 transition-transform duration-200 motion-reduce:transition-none",
                open && "rotate-180",
              )}
              aria-hidden
            />
          </span>
        </button>
        <div className="flex shrink-0 items-center">
          {onMoveUp ? (
            <IconButton label="Move up" onClick={onMoveUp}>
              <ArrowUp className="size-4" />
            </IconButton>
          ) : (
            onMoveDown && <span aria-hidden className="size-9" />
          )}
          {onMoveDown ? (
            <IconButton label="Move down" onClick={onMoveDown}>
              <ArrowDown className="size-4" />
            </IconButton>
          ) : (
            onMoveUp && <span aria-hidden className="size-9" />
          )}
          <IconButton label={removeLabel} tone="danger" onClick={onRemove}>
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      </div>
      {open && (
        <div
          id={bodyId}
          className={cn("pb-8 pt-1", when !== undefined && "sm:pl-[6.25rem]")}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/** A count printed as a small outlined tag: "5 achievements". */
export function CountTag({
  count,
  one,
  many,
}: {
  count: number;
  one: string;
  many: string;
}) {
  return (
    <span className="tag-outline">
      {count} {count === 1 ? one : many}
    </span>
  );
}

/** What needs a look, on a pink-edged tag: "2 points to improve". */
export function NeedsTag({ children }: { children: ReactNode }) {
  return (
    <span className="label-chip text-[0.78125rem] [--label-edge:var(--pink)]">
      {children}
    </span>
  );
}

/** "Add another": a quiet line of words under the list, not a box. */
export function AddButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="-ml-2 mt-3 inline-flex min-h-11 w-fit items-center gap-2 rounded-control px-2 text-[0.9375rem] font-semibold text-teal-deep transition-colors hover:bg-teal-tint"
    >
      <Plus className="size-4" aria-hidden />
      {children}
    </button>
  );
}

/** Shown in a section with nothing in it yet. */
export function EmptyHint({ children }: { children: ReactNode }) {
  return <p className="mb-4 text-[0.9375rem] text-ink-3">{children}</p>;
}
