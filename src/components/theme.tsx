import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type Theme, usePreferenceActions, usePreferences } from "@/data";
import { m } from "@/paraglide/messages.js";

const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Page backgrounds, so the browser and installed-app chrome match the chosen Theme. */
const THEME_COLOR = { light: "#f5f5f7", dark: "#000000" };

function applyDark(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.setAttribute("content", dark ? THEME_COLOR.dark : THEME_COLOR.light);
  }
}

/** Keeps the `dark` class on <html> in sync with the Theme preference and, for System, the OS. */
export function ThemeEffect() {
  const { theme } = usePreferences();

  useEffect(() => {
    if (theme !== "system") {
      applyDark(theme === "dark");
      return;
    }
    const media = window.matchMedia(DARK_QUERY);
    const apply = () => applyDark(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  return null;
}

const THEME_OPTIONS: { value: Theme; label: () => string; Icon: typeof Sun }[] = [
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
        const option = THEME_OPTIONS.find((o) => o.value === value);
        if (option) setTheme(option.value);
      }}
      className="rounded-full bg-muted p-0.5"
    >
      {THEME_OPTIONS.map(({ value, label, Icon }) => (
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
