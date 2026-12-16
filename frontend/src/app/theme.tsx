import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  applyToDocument,
  isThemeChoice,
  readStored,
  resolveTheme,
  store,
  THEME_KEY,
  transition,
  type Origin,
  type ThemeChoice,
} from "./appearance";
import { ThemeContext } from "./theme-context";

function systemPrefersDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/**
 * Applies light/dark to <html data-theme>, and follows the device when the theme is
 * "system".
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>(() =>
    readStored(THEME_KEY, isThemeChoice, "system"),
  );
  const [systemDark, setSystemDark] = useState(systemPrefersDark);
  const current = useRef({ choice, systemDark });
  current.current = { choice, systemDark };

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) =>
      setSystemDark(event.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const resolved = resolveTheme(choice, systemDark);

  useEffect(() => {
    applyToDocument(resolved);
  }, [resolved]);

  const setChoice = useCallback((next: ThemeChoice, origin?: Origin) => {
    const now = current.current;
    if (next === now.choice) return;
    store(THEME_KEY, next);
    transition(() => {
      applyToDocument(resolveTheme(next, now.systemDark));
      setChoiceState(next);
    }, origin);
  }, []);

  const value = useMemo(
    () => ({ choice, resolved, setChoice }),
    [choice, resolved, setChoice],
  );
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}
