import { cn } from "@/lib/cn";
import { passwordStrength } from "./passwordStrength";

const words = ["Too short", "Weak", "Fair", "Strong", "Very strong"];

/** Four tape segments that fill as the password gets stronger. */
export function PasswordMeter({ password }: { password: string }) {
  const strength = passwordStrength(password);
  if (!password) return null;
  return (
    <div className="flex items-center gap-3" aria-live="polite">
      <div className="flex flex-1 gap-1" aria-hidden>
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={cn(
              "h-1.5 flex-1 rounded-[1px] transition-colors duration-200",
              strength < step
                ? "bg-surface-3"
                : strength >= 3
                  ? "bg-fit-strong"
                  : "bg-tape",
            )}
          />
        ))}
      </div>
      <span className="w-24 text-right text-[0.8125rem] font-semibold text-ink-2">
        {words[strength]}
      </span>
    </div>
  );
}
