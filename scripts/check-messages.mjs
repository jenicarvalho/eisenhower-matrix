// Fails when a locale's messages don't have exactly the base locale's keys. Paraglide would
// otherwise fall back to English for a missing key, leaving the UI half-translated.
import { readFileSync } from "node:fs";

const settings = JSON.parse(readFileSync("project.inlang/settings.json", "utf8"));
const pattern = settings["plugin.inlang.messageFormat"].pathPattern;

/** @param {string} locale */
function keys(locale) {
  const messages = JSON.parse(readFileSync(pattern.replace("{locale}", locale), "utf8"));
  return new Set(Object.keys(messages).filter((key) => key !== "$schema"));
}

const base = keys(settings.baseLocale);
const problems = [];
for (const locale of settings.locales) {
  if (locale === settings.baseLocale) continue;
  const translated = keys(locale);
  for (const key of base) if (!translated.has(key)) problems.push(`${locale}: missing "${key}"`);
  for (const key of translated) if (!base.has(key)) problems.push(`${locale}: unknown "${key}"`);
}

if (problems.length > 0) {
  console.error(`Messages out of sync with ${settings.baseLocale}:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
