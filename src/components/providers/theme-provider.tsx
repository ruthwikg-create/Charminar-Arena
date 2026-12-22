"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  parseThemePreference,
  THEME_COOKIE_NAME,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "@/lib/theme";

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: "light" | "dark";
  setPreference: (next: ThemePreference) => void;
  cycleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  preference: "system",
  resolved: "light",
  setPreference: () => {},
  cycleTheme: () => {},
});

function resolveSystem(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyThemeToDom(pref: ThemePreference): "light" | "dark" {
  const effective = pref === "system" ? resolveSystem() : pref;
  const root = document.documentElement;
  root.classList.toggle("dark", effective === "dark");
  root.dataset.theme = effective;
  root.style.colorScheme = effective;
  return effective;
}

function persistTheme(pref: ThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  const maxAge = 60 * 60 * 24 * 365;
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${THEME_COOKIE_NAME}=${pref}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

export function ThemeProvider({
  initialPreference = "dark",
  children,
}: {
  initialPreference?: ThemePreference;
  children: ReactNode;
}) {
  const [preference, setPreferenceState] = useState<ThemePreference>(initialPreference);
  const [resolved, setResolved] = useState<"light" | "dark">(
    initialPreference === "light" ? "light" : "dark",
  );

  // Sync with saved localStorage/system preference on mount (without CSP-unsafe inline script)
  useEffect(() => {
    let saved: ThemePreference = initialPreference;
    try {
      const fromStorage = localStorage.getItem(THEME_STORAGE_KEY);
      if (fromStorage) {
        saved = parseThemePreference(fromStorage);
      }
    } catch {
      // ignore
    }
    const eff = applyThemeToDom(saved);
    const id = setTimeout(() => {
      setPreferenceState(saved);
      setResolved(eff);
    }, 0);
    return () => clearTimeout(id);
  }, [initialPreference]);

  // Listen to OS system theme changes when preference === "system"
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (preference === "system") {
        setResolved(applyThemeToDom("system"));
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    persistTheme(next);
    setResolved(applyThemeToDom(next));
  }, []);

  const cycleTheme = useCallback(() => {
    const next: ThemePreference = resolved === "dark" ? "light" : "dark";
    setPreference(next);
  }, [resolved, setPreference]);

  return (
    <ThemeContext.Provider value={{ preference, resolved, setPreference, cycleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
