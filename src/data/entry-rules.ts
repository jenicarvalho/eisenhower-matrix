import type { Location, Task } from "./types";

/** A field a Quadrant requires before a Task may enter it. */
export type EntryRequirement = "dueDate" | "delegatedTo";

/**
 * What stops a Task with these details from entering `location`, or null if nothing does:
 * Schedule needs a due date, and Delegate needs "Delegated to".
 */
export function missingForEntry(
  location: Location,
  details: Pick<Task, "dueDate" | "delegatedTo">,
): EntryRequirement | null {
  if (location === "schedule" && !details.dueDate) return "dueDate";
  if (location === "delegate" && !details.delegatedTo?.trim()) return "delegatedTo";
  return null;
}
