import type { Location, Task } from "./types";

/** A field a Quadrant requires before a Task may enter it. */
export type EntryRequirement = "dueDate" | "delegatedTo";

/** The details the Quadrant entry rules look at. */
export type EntryDetails = Pick<Task, "dueDate" | "delegatedTo">;

/**
 * What stops a Task with these details from entering `location`, or null if nothing does:
 * Schedule needs a due date, and Delegate needs "Delegated to".
 */
export function missingForEntry(
  location: Location,
  details: EntryDetails,
): EntryRequirement | null {
  if (location === "schedule" && !details.dueDate) return "dueDate";
  if (location === "delegate" && !details.delegatedTo?.trim()) return "delegatedTo";
  return null;
}

/**
 * What to ask for when a Task is dropped from `from` into `to`, or null to move it at once.
 * Moving within a list never asks. Entering Delegate always asks, pre-filled with any stored
 * value, so the owner is confirmed; entering Schedule asks only when there is no due date.
 */
export function promptForEntry(
  from: Location,
  to: Location,
  details: EntryDetails,
): EntryRequirement | null {
  if (from === to) return null;
  if (to === "delegate") return "delegatedTo";
  return missingForEntry(to, details);
}
