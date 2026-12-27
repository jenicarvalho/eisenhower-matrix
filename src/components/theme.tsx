import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type Theme, usePreferenceActions, usePreferences } from "@/data";
import { m } from "@/paraglide/messages.js";

const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Keeps the `dark` class on <html> in sync with the Theme preference and, for System, the OS. */
export function ThemeEffect() {
  const { theme } = usePreferences();

  useEffect(() => {
    const root = document.documentElement;
    if (theme !== "system") {
      root.classList.toggle("dark", theme === "dark");
      return;
    }
    const media = window.matchMedia(DARK_QUERY);
    const apply = () => root.classList.toggle("dark", media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  return null;
}

const OPTIONS: { value: Theme; label: () => string; Icon: typeof Sun }[] = [
  { value: "light", label: m.theme_light, Icon: Sun },
  { value: "dark", label: m.theme_dark, Icon: Moon },
  { value: "system", label: m.theme_system, Icon: Monitor },
];

export function ThemeToggle() {
  const { theme } = usePreferences();
  const { setTheme } = usePreferenceActions();

  return (
    <ToggleGroup
      type="single"
      aria-label={m.theme_label()}
      value={theme}
      onValueChange={(value) => {
        // Clicking the active item would deselect it; keep a theme selected.
        if (value) setTheme(value as Theme);
      }}
      className="rounded-full bg-muted p-0.5"
    >
      {OPTIONS.map(({ value, label, Icon }) => (
        <ToggleGroupItem
          key={value}
          value={value}
          aria-label={label()}
          title={label()}
          className="size-7 min-w-7 rounded-full! px-0 text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm"
        >
          <Icon className="size-4" />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
