import { useLiveQuery } from "@tanstack/react-db";
import { useStore } from "./provider";
import { type Locale, PREFERENCES_ID, type Preferences, type Theme } from "./types";

const DEFAULT_PREFERENCES: Preferences = { id: PREFERENCES_ID, theme: "system", locale: null };

export function usePreferences(): Preferences {
  const { preferences } = useStore();
  const { data } = useLiveQuery((q) => q.from({ prefs: preferences }));
  return data.find((prefs) => prefs.id === PREFERENCES_ID) ?? DEFAULT_PREFERENCES;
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

  return {
    setTheme: (theme: Theme) => save({ theme }),
    setLocale: (locale: Locale) => save({ locale }),
  };
}
