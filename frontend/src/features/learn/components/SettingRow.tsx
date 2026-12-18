import type { ReactNode } from "react";

/** One setting on a hairline: its name and a hint on the left, the control on the right. */
export function SettingRow({
  label,
  hint,
  labelFor,
  children,
}: {
  label: string;
  hint?: ReactNode;
  labelFor?: string;
  children: ReactNode;
}) {
  const Label = labelFor ? "label" : "p";
  return (
    <div className="grid gap-x-8 gap-y-3 border-b border-line py-5 sm:grid-cols-[13rem_minmax(0,1fr)]">
      <div>
        <Label htmlFor={labelFor} className="block font-semibold">
          {label}
        </Label>
        {hint && <p className="mt-1 text-[0.875rem] text-ink-2">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
