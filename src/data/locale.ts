import type { Locale } from "./types";

/**
 * The active locale: the stored choice, or on a first visit (none stored) Portuguese for any
 * `pt` browser language and English otherwise.
 */
export function resolveLocale(stored: Locale | null, browserLanguage: string): Locale {
  if (stored) return stored;
  return browserLanguage.toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}
