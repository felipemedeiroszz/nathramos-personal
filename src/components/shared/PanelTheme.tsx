"use client";
import { useLayoutEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export type PanelTheme = "light" | "dark";

export function usePanelTheme(area: "student" | "admin") {
  const themeKey = "nath." + area + ".theme";
  const [theme, setTheme] = useState<PanelTheme>("light");
  useLayoutEffect(() => {
    try {
      setTheme(localStorage.getItem(themeKey) === "dark" ? "dark" : "light");
    } catch {
      // Storage may be disabled in private browsing.
    }
    function sync(event: StorageEvent) {
      if (event.key === themeKey || event.key === null)
        setTheme(event.newValue === "dark" ? "dark" : "light");
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [themeKey]);
  function changeTheme(next: PanelTheme) {
    setTheme(next);
    try {
      localStorage.setItem(themeKey, next);
    } catch {
      // Keep the selection in memory when persistence is unavailable.
    }
  }
  return { theme, changeTheme };
}
export function PanelThemeSwitch({
  theme,
  onThemeChange,
  en,
}: {
  theme: PanelTheme;
  onThemeChange: (next: PanelTheme) => void;
  en: boolean;
}) {
  return (
    <div
      className="panel-theme"
      role="group"
      aria-label={en ? "App theme" : "Tema do app"}
    >
      <button
        type="button"
        aria-label={en ? "Dark theme" : "Tema escuro"}
        aria-pressed={theme === "dark"}
        onClick={() => onThemeChange("dark")}
      >
        <Moon size={19} />
      </button>
      <button
        type="button"
        aria-label={en ? "Light theme" : "Tema claro"}
        aria-pressed={theme === "light"}
        onClick={() => onThemeChange("light")}
      >
        <Sun size={19} />
      </button>
    </div>
  );
}
