import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button type="button" className="site-theme-switch" role="switch"
      aria-label="Dark mode" aria-checked={theme === "dark"} onClick={toggle}>
      <span aria-hidden="true">
        <Sun size={14} data-selected={theme === "light"} />
        <Moon size={14} data-selected={theme === "dark"} />
      </span>
    </button>
  );
}
