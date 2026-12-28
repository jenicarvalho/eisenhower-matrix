import type { Locale } from "./types";

/**
 * The active locale: the stored choice, or on a first visit (none stored) Portuguese for any
 * `pt` browser language, Italian for any `it` one, and English otherwise.
 */
export function resolveLocale(stored: Locale | null, browserLanguage: string): Locale {
  if (stored) return stored;
  const language = browserLanguage.toLowerCase();
  if (language.startsWith("pt")) return "pt-BR";
  if (language.startsWith("it")) return "it";
  return "en";
}
