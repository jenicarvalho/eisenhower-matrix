import { ChevronDown, Languages } from "lucide-react";
import { Fragment, type ReactNode, useEffect, useLayoutEffect } from "react";
import { type Locale, resolveLocale, usePreferenceActions, usePreferences } from "@/data";
import { m } from "@/paraglide/messages.js";
import { overwriteGetLocale } from "@/paraglide/runtime.js";

/** The stored locale while the app is mounted. Null: none stored, or the app isn't mounted. */
let storedLocale: Locale | null = null;

function applyStoredLocale(locale: Locale | null) {
  storedLocale = locale;
}

// Paraglide's messages read the locale on every call. Until Preferences load (or if storage
// fails) that is the browser's language.
overwriteGetLocale(() => resolveLocale(storedLocale, navigator.language));

function useActiveLocale(): Locale {
  const { locale } = usePreferences();
  return resolveLocale(locale, navigator.language);
}

/**
 * Applies the active locale to messages, dates and the page. Messages are plain function
 * calls, so a switch remounts the tree below to render every string again.
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const { locale: stored } = usePreferences();
  const locale = resolveLocale(stored, navigator.language);
  // Applied during render too, so the children's first render already uses it. Idempotent.
  applyStoredLocale(stored);

  // The committed value wins over any discarded render, and survives StrictMode's remount.
  useLayoutEffect(() => {
    applyStoredLocale(stored);
    return () => applyStoredLocale(null);
  }, [stored]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = m.app_name();
  }, [locale]);

  return <Fragment key={locale}>{children}</Fragment>;
}

/** Each language named in itself, so it can be found whatever the active locale. */
const LANGUAGE_OPTIONS: { value: Locale; name: string; abbreviation: string }[] = [
  { value: "en", name: "English", abbreviation: "EN" },
  { value: "pt-BR", name: "Português (Brasil)", abbreviation: "PT" },
  { value: "it", name: "Italiano", abbreviation: "IT" },
];

/** Set when the user switches, so the remounted selector takes focus back. */
let refocusLanguageSelect = false;

/** The header's language selector: a native select under a compact abbreviation of the active language. */
export function LanguageSelect() {
  const active = useActiveLocale();
  const { setLocale } = usePreferenceActions();
  const abbreviation = LANGUAGE_OPTIONS.find((option) => option.value === active)?.abbreviation;

  return (
    <div className="relative flex h-8 items-center gap-1 rounded-full px-1.5 sm:px-2 text-muted-foreground text-sm transition-[color,box-shadow] hover:text-foreground has-[select:focus-visible]:ring-[3px] has-[select:focus-visible]:ring-ring/50">
      <Languages aria-hidden className="size-[18px]" />
      <span aria-hidden className="font-medium">
        {abbreviation}
      </span>
      <ChevronDown aria-hidden className="size-3.5" />
      <select
        aria-label={m.language_label()}
        title={m.language_label()}
        value={active}
        ref={(element) => {
          if (element && refocusLanguageSelect) {
            refocusLanguageSelect = false;
            element.focus();
          }
        }}
        onChange={(event) => {
          const language = LANGUAGE_OPTIONS.find((o) => o.value === event.target.value);
          if (!language) return;
          refocusLanguageSelect = true;
          setLocale(language.value);
        }}
        className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0 outline-none"
      >
        {LANGUAGE_OPTIONS.map(({ value, name }) => (
          <option key={value} value={value} lang={value}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}
