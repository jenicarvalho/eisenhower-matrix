import { getLocale } from "@/paraglide/runtime.js";

/**
 * A date-only `YYYY-MM-DD` string in the active locale's short format, e.g. "Mar 15", with the
 * year added when it isn't the current one.
 */
export function formatDueDate(isoDate: string): string {
  // At local midday: `new Date("YYYY-MM-DD")` would be UTC midnight, the day before in the Americas.
  const date = new Date(`${isoDate}T12:00:00`);
  const year = date.getFullYear();
  return new Intl.DateTimeFormat(getLocale(), {
    month: "short",
    day: "numeric",
    year: year === new Date().getFullYear() ? undefined : "numeric",
  }).format(date);
}
