"use client";

import { Moon, Sun } from "lucide-react";
import { useIsDarkMode } from "@/hooks/useMediaQuery";

/**
 * Temporary toggle: flips the `dark` class on <html> (not saved between visits).
 * TODO(theme): once next-themes is installed, replace the click handler with
 *   const { resolvedTheme, setTheme } = useTheme();
 *   setTheme(resolvedTheme === "dark" ? "light" : "dark");
 * Colours need no changes: every `main-*` token already has a `.dark` value in globals.css.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const dark = useIsDarkMode();

  return (
    <button
      type="button"
      onClick={() => document.documentElement.classList.toggle("dark")}
      className={`rounded-full p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary ${className}`}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
    </button>
  );
}
