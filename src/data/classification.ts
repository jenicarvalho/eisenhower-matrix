import type { Location } from "./types";

/** An answer to "Urgent?" or "Important?" in the creation dialog. */
export type Answer = "yes" | "no" | "skip";

/** The Classification rule. Skipping either question leaves the Task in the Inbox. */
export function classify(urgent: Answer, important: Answer): Location {
  if (urgent === "skip" || important === "skip") return "inbox";
  if (important === "yes") return urgent === "yes" ? "do" : "schedule";
  return urgent === "yes" ? "delegate" : "eliminate";
}
