import { useRef, useState } from "react";
import { REQUIRED_MESSAGES } from "@/components/field";
import { type EntryRequirement, type Location, missingForEntry, type Task } from "@/data";

/**
 * Enforces the Quadrant entry rules in a form: `check` reports whether the details may enter
 * the location and, if not, flags the missing field and moves focus to it.
 */
export function useEntryCheck() {
  const [missing, setMissing] = useState<EntryRequirement | null>(null);
  const dueDateRef = useRef<HTMLInputElement>(null);
  const delegatedToRef = useRef<HTMLInputElement>(null);

  function check(location: Location, details: Pick<Task, "dueDate" | "delegatedTo">) {
    const need = missingForEntry(location, details);
    setMissing(need);
    if (need === "dueDate") dueDateRef.current?.focus();
    if (need === "delegatedTo") delegatedToRef.current?.focus();
    return need === null;
  }

  return {
    check,
    /** The error to show for a field, if it is the one missing. */
    errorFor: (field: EntryRequirement) => (missing === field ? REQUIRED_MESSAGES[field]() : null),
    /** Clears the error once the user edits the field. */
    clear: () => setMissing(null),
    dueDateRef,
    delegatedToRef,
  };
}
