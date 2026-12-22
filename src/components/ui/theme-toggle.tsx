"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";
import { playSfx } from "@/lib/sound";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { resolved, cycleTheme } = useTheme();
  const isDark = resolved === "dark";

  return (
    <button
      type="button"
      onClick={() => {
        void playSfx("click");
        cycleTheme();
      }}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      data-testid="theme-toggle"
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] border border-line bg-surface-elevated text-fg hover:border-crimson hover:text-crimson-text transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-crimson focus-visible:outline-offset-2 ${className}`}
    >
      {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}
