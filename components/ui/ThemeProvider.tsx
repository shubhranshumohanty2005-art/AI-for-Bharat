"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "creditsetu_theme_pref_v1";
export const THEME_COOKIE_NAME = "creditsetu_theme";

export const THEME_COLOR_LIGHT = "#0B2A5B";
export const THEME_COLOR_DARK = "#091326";

/**
 * Compact synchronous script injected in <head> before paint to avoid FOUC.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k="${THEME_STORAGE_KEY}",c="${THEME_COOKIE_NAME}",p="";try{p=localStorage.getItem(k)||"";}catch(e){}if(p!=="light"&&p!=="dark"&&p!=="system"){var m=document.cookie.match(new RegExp("(?:^|; )"+c+"=([^;]*)"));p=m?decodeURIComponent(m[1]):"system";}if(p!=="light"&&p!=="dark"&&p!=="system"){p="system";}var r=p==="system"?(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):p;var d=document.documentElement;d.dataset.theme=r;d.style.colorScheme=r;var meta=document.querySelector('meta[name="theme-color"]');if(meta){meta.setAttribute("content",r==="dark"?"${THEME_COLOR_DARK}":"${THEME_COLOR_LIGHT}");}}catch(e){}})();`;

function isValidThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

function readCookieTheme(): ThemePreference | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${THEME_COOKIE_NAME}=([^;]*)`)
  );
  if (!match || !match[1]) return null;
  try {
    const decoded = decodeURIComponent(match[1]);
    return isValidThemePreference(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

export function readStoredThemePreference(): ThemePreference {
  if (typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (isValidThemePreference(stored)) {
        return stored;
      }
    } catch {
      // Ignore storage access failures in restricted contexts
    }
  }
  const cookiePref = readCookieTheme();
  if (cookiePref) return cookiePref;
  return "system";
}

export function getSystemResolvedTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === "light" || pref === "dark") return pref;
  return getSystemResolvedTheme();
}

export function applyResolvedThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;

  const themeColor =
    resolved === "dark" ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta && document.head) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    document.head.appendChild(meta);
  }
  if (meta) {
    meta.setAttribute("content", themeColor);
  }
}

export function persistThemePreference(pref: ThemePreference): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, pref);
    } catch {
      // Ignore storage errors
    }
  }
  if (typeof document !== "undefined") {
    document.cookie = `${THEME_COOKIE_NAME}=${encodeURIComponent(
      pref
    )}; path=/; max-age=31536000; SameSite=Lax`;
  }
}

export interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (next: ThemePreference) => void;
  cycleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const CYCLE_ORDER: readonly ThemePreference[] = ["light", "dark", "system"];

export function getNextThemePreference(
  current: ThemePreference
): ThemePreference {
  const idx = CYCLE_ORDER.indexOf(current);
  return CYCLE_ORDER[(idx + 1) % CYCLE_ORDER.length] ?? "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>("light");
  const [hydrated, setHydrated] = useState(false);

  const resolvedTheme: ResolvedTheme =
    preference === "system" ? systemTheme : preference;

  useEffect(() => {
    const stored = readStoredThemePreference();
    const sys = getSystemResolvedTheme();
    setPreferenceState(stored);
    setSystemTheme(sys);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    applyResolvedThemeToDocument(resolvedTheme);
    persistThemePreference(preference);
  }, [hydrated, preference, resolvedTheme]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event?: MediaQueryListEvent) => {
      const nextSystem: ResolvedTheme =
        (event ? event.matches : mq.matches) ? "dark" : "light";
      setSystemTheme(nextSystem);
    };

    handleChange();

    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", handleChange);
      return () => mq.removeEventListener("change", handleChange);
    }
    if (typeof mq.addListener === "function") {
      mq.addListener(handleChange);
      return () => mq.removeListener(handleChange);
    }
    return undefined;
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
  }, []);

  const cycleTheme = useCallback(() => {
    setPreferenceState((prev) => getNextThemePreference(prev));
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolvedTheme,
      setPreference,
      cycleTheme,
    }),
    [preference, resolvedTheme, setPreference, cycleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}

export function useOptionalTheme(): ThemeContextValue | null {
  return useContext(ThemeContext);
}
