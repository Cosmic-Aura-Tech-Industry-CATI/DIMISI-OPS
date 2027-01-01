"use client";

import { Moon, Sun } from "lucide-react";
import {
  AnimatedThemeToggler,
  type TransitionVariant,
} from "@/components/ui/animated-theme-toggler";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export interface ThemeToggleProps {
  className?: string;
  variant?: TransitionVariant;
  duration?: number;
  fromCenter?: boolean;
}

export function ThemeToggle({
  className,
  variant = "circle",
  duration = 450,
  fromCenter = false,
}: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <AnimatedThemeToggler
      style={{ borderRadius: "7px" }}
      className={cn(
        "flex h-8 w-16 shrink-0 cursor-pointer items-center rounded-[7px] p-1 transition-all duration-300 backdrop-blur-xl motion-reduce:transition-none",
        isDark
          ? "border border-[var(--glass-border)] bg-zinc-950/90 hover:border-[var(--glass-border-hover)]"
          : "border border-[var(--glass-border)] bg-white/90 hover:border-[var(--glass-border-hover)]",
        className,
      )}
      role="switch"
      aria-label="Dark mode"
      aria-checked={isDark}
      theme={theme}
      onThemeChange={setTheme}
      variant={variant}
      duration={duration}
      fromCenter={fromCenter}
    >
      <span className="flex w-full items-center justify-between" aria-hidden="true">
        <span
          className={cn(
            "flex h-6 w-6 items-center justify-center rounded-full transition-transform duration-300 motion-reduce:transition-none",
            isDark
              ? "translate-x-0 [background:var(--gradient-button)] text-[var(--primary-foreground)]"
              : "translate-x-8 bg-[#e8dfd5] text-[#2a1d14]",
          )}
        >
          {isDark ? (
            <Moon className="h-3.5 w-3.5" strokeWidth={1.75} />
          ) : (
            <Sun className="h-3.5 w-3.5" strokeWidth={1.75} />
          )}
        </span>
        <span
          className={cn(
            "flex h-6 w-6 items-center justify-center rounded-full transition-transform duration-300 motion-reduce:transition-none",
            isDark
              ? "translate-x-0 bg-transparent text-zinc-400"
              : "-translate-x-8 bg-transparent text-[#5e4a3b]",
          )}
        >
          {isDark ? (
            <Sun className="h-3.5 w-3.5" strokeWidth={1.6} />
          ) : (
            <Moon className="h-3.5 w-3.5" strokeWidth={1.6} />
          )}
        </span>
      </span>
    </AnimatedThemeToggler>
  );
}
