import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** The form-level problem message, announced to screen readers. */
export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex gap-2.5 rounded-control border-[1.5px] border-pin bg-pin-soft px-3.5 py-3 text-[0.9375rem] text-ink"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-pin" aria-hidden />
      <span>{children}</span>
    </div>
  );
}
