import { ChevronDown, Languages } from "lucide-react";
import { Fragment, type ReactNode, useEffect } from "react";
import { type Locale, usePreferenceActions, usePreferences } from "@/data";
import { m } from "@/paraglide/messages.js";
import { overwriteGetLocale } from "@/paraglide/runtime.js";

/** The locale for a first visit: Portuguese for any `pt` browser language, English otherwise. */
function detectLocale(language: string): Locale {
  return language.toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}

/** The stored choice, while the app is mounted. Null means "follow the browser". */
let chosenLocale: Locale | null = null;

// Paraglide's messages read the locale on every call. Until Preferences load (or if storage
// fails) that is the browser's language.
overwriteGetLocale(() => chosenLocale ?? detectLocale(navigator.language));

function useActiveLocale(): Locale {
  const { locale } = usePreferences();
  // Set before the children render, so their messages and dates use the new locale.
  setChosenLocale(locale);
  return locale ?? detectLocale(navigator.language);
}

function setChosenLocale(locale: Locale | null) {
  chosenLocale = locale;
}

/**
 * Applies the active locale to messages, dates and the page. Messages are plain function
 * calls, so a switch remounts the tree below to render every string again.
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = useActiveLocale();

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = m.app_name();
  }, [locale]);

  useEffect(() => () => setChosenLocale(null), []);

  return <Fragment key={locale}>{children}</Fragment>;
}

/** Each language named in itself, so it can be found whatever the active locale. */
const LANGUAGES: { value: Locale; name: string; short: string }[] = [
  { value: "en", name: "English", short: "EN" },
  { value: "pt-BR", name: "Português (Brasil)", short: "PT" },
];

/** Set when the user switches, so the remounted selector takes focus back. */
let refocusLanguageSelect = false;

/** The header's language selector: a native select under a compact "EN" / "PT" face. */
export function LanguageSelect() {
  const active = useActiveLocale();
  const { setLocale } = usePreferenceActions();
  const short = LANGUAGES.find((language) => language.value === active)?.short;

  return (
    <div className="relative flex h-8 items-center gap-1 rounded-full px-1.5 sm:px-2 text-muted-foreground text-sm transition-[color,box-shadow] hover:text-foreground has-[select:focus-visible]:ring-[3px] has-[select:focus-visible]:ring-ring/50">
      <Languages aria-hidden className="size-[18px]" />
      <span aria-hidden className="font-medium">
        {short}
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
          const language = LANGUAGES.find((l) => l.value === event.target.value);
          if (!language) return;
          refocusLanguageSelect = true;
          setLocale(language.value);
        }}
        className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0 outline-none"
      >
        {LANGUAGES.map(({ value, name }) => (
          <option key={value} value={value} lang={value}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}
