import { useRef, useState } from "react";
import { type EntryDetails, type EntryRequirement, type Location, missingForEntry } from "@/data";
import { m } from "@/paraglide/messages.js";

/** The message for a missing entry requirement. */
const REQUIRED_MESSAGES = {
  dueDate: m.due_date_required,
  delegatedTo: m.delegated_to_required,
} as const;

/**
 * Enforces the Quadrant entry rules in a form: `check` reports whether the details may enter
 * the location and, if not, flags the missing field and moves focus to it.
 */
export function useEntryCheck() {
  const [missing, setMissing] = useState<EntryRequirement | null>(null);
  const dueDateRef = useRef<HTMLInputElement>(null);
  const delegatedToRef = useRef<HTMLInputElement>(null);

  function check(location: Location, details: EntryDetails) {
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
