import { eq, isNull, useLiveQuery } from "@tanstack/react-db";
import { generateKeyBetween } from "fractional-indexing";
import type { EntryDetails } from "./entry-rules";
import { useStore } from "./provider";
import type { Location, Task } from "./types";

/** Unarchived Tasks in a Location: uncompleted first, then by manual order. */
export function useTasks(location: Location): Task[] {
  const { tasks } = useStore();
  const { data } = useLiveQuery((q) =>
    q
      .from({ task: tasks })
      .where(({ task }) => eq(task.location, location))
      .where(({ task }) => isNull(task.archivedAt))
      .orderBy(({ task }) => task.completed, "asc")
      .orderBy(({ task }) => task.order, { direction: "asc", stringSort: "lexical" }),
  );
  return data;
}

/** The input to `createTask`. Description and due date are optional. */
type NewTask = {
  title: string;
  location: Location;
  description?: string;
  /** A local date, `YYYY-MM-DD`, or null for none. */
  dueDate?: string | null;
  /** Who a Delegate Task goes to. */
  delegatedTo?: string | null;
};

/** The details of a Task the edit dialog changes. Omitted fields are kept. */
export type TaskDetails = Partial<Pick<Task, "title" | "description" | "dueDate" | "delegatedTo">>;

export function useTaskActions() {
  const { tasks } = useStore();

  /** Creates a Task at the top of its Location. Blank titles are ignored. */
  function createTask(draft: NewTask): Task | null {
    const { title, location } = draft;
    const trimmed = title.trim();
    if (!trimmed) return null;

    const first = firstOrder(tasks.toArray, location);
    // Every write sends the full record (see the spec's data module notes).
    const task: Task = {
      id: crypto.randomUUID(),
      title: trimmed,
      description: draft.description?.trim() ?? "",
      dueDate: draft.dueDate ?? null,
      completed: false,
      createdAt: new Date().toISOString(),
      location,
      order: generateKeyBetween(null, first),
      delegatedTo: draft.delegatedTo?.trim() || null,
      archivedAt: null,
    };
    tasks.insert(task);
    return task;
  }

  /**
   * Moves a Task to a Location, between the Tasks rendered just above (`after`) and
   * just below (`before`) the drop position; null means the top or the bottom.
   * Only the moved Task's record is rewritten: its neighbors keep their order. `details`
   * are written with the move, for what the target Quadrant requires (see `missingForEntry`).
   */
  function moveTask(
    id: string,
    to: { location: Location; after: string | null; before: string | null },
    details: Partial<EntryDetails> = {},
  ) {
    const current = tasks.get(id);
    if (!current) return;
    const above = to.after ? (tasks.get(to.after)?.order ?? null) : null;
    const below = to.before ? (tasks.get(to.before)?.order ?? null) : null;
    // Every write sends the full record (see the spec's data module notes).
    const next: Task = {
      ...current,
      ...details,
      location: to.location,
      order: generateKeyBetween(above, below),
    };
    tasks.update(id, (draft) => Object.assign(draft, next));
  }

  /** Changes a Task's details. A blank title is ignored and keeps the old one. */
  function updateTask(id: string, changes: TaskDetails) {
    const current = tasks.get(id);
    if (!current) return;
    const title = changes.title?.trim() || current.title;
    // Every write sends the full record (see the spec's data module notes).
    const next: Task = {
      ...current,
      ...changes,
      title,
      description: changes.description?.trim() ?? current.description,
    };
    tasks.update(id, (draft) => Object.assign(draft, next));
  }

  /** Removes a Task for good. */
  function deleteTask(id: string) {
    if (tasks.has(id)) tasks.delete(id);
  }

  return { createTask, moveTask, updateTask, deleteTask };
}

function firstOrder(all: Task[], location: Location): string | null {
  let first: string | null = null;
  for (const task of all) {
    if (task.location !== location || task.archivedAt !== null) continue;
    if (first === null || task.order < first) first = task.order;
  }
  return first;
}
