import { useLiveQuery } from "@tanstack/react-db";
import { useStore } from "./provider";
import { type Locale, PREFERENCES_ID, type Preferences, type Theme } from "./types";

/**
 * A plain copy of the Theme for the inline script in index.html, which runs
 * before first paint and must not depend on how TanStack DB lays out storage.
 */
const THEME_MIRROR_KEY = "eisenhower-matrix:theme";

const DEFAULT_PREFERENCES: Preferences = {
  id: PREFERENCES_ID,
  theme: "system",
  locale: null,
  hasMovedTask: false,
};

export function usePreferences(): Preferences {
  const { preferences } = useStore();
  const { data } = useLiveQuery((q) => q.from({ prefs: preferences }));
  // Records stored before a field existed lack it, so the defaults fill the gaps.
  return { ...DEFAULT_PREFERENCES, ...data.find((prefs) => prefs.id === PREFERENCES_ID) };
}

export function usePreferenceActions() {
  const { preferences } = useStore();

  // Every write sends the full record (see the spec's data module notes).
  function save(change: Partial<Omit<Preferences, "id">>) {
    const current = preferences.get(PREFERENCES_ID);
    const next: Preferences = { ...DEFAULT_PREFERENCES, ...current, ...change, id: PREFERENCES_ID };
    if (current) {
      preferences.update(PREFERENCES_ID, (draft) => Object.assign(draft, next));
    } else {
      preferences.insert(next);
    }
  }

  function setTheme(theme: Theme) {
    save({ theme });
    localStorage.setItem(THEME_MIRROR_KEY, theme);
  }

  function setLocale(locale: Locale) {
    save({ locale });
  }

  /** Remembers that a Task has been moved, so the first-move hint goes away for good. */
  function markTaskMoved() {
    if (!preferences.get(PREFERENCES_ID)?.hasMovedTask) save({ hasMovedTask: true });
  }

  return { setTheme, setLocale, markTaskMoved };
}
