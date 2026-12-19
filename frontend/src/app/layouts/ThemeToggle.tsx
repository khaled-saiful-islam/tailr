import { Moon, Sun } from "lucide-react";
import { originOf } from "@/app/appearance";
import { useAppearance } from "@/features/settings/useAppearance";
import { shellIconButton } from "./shellStyles";

/**
 * Flip between the light paper and the black stock. The account menu still offers
 * "Match my device"; this is the one-tap switch.
 */
export function ThemeToggle() {
  const { resolved, chooseTheme } = useAppearance();
  const dark = resolved === "dark";
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(event) => chooseTheme(dark ? "light" : "dark", originOf(event))}
      className={shellIconButton}
    >
      {dark ? (
        <Sun className="size-5" aria-hidden />
      ) : (
        <Moon className="size-5" aria-hidden />
      )}
    </button>
  );
}
