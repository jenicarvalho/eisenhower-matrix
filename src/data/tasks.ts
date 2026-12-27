import { eq, isNull, useLiveQuery } from "@tanstack/react-db";
import { generateKeyBetween } from "fractional-indexing";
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

export type NewTask = { title: string; location?: Location };

export function useTaskActions() {
  const { tasks } = useStore();

  /** Creates a Task at the top of its Location. Blank titles are ignored. */
  function createTask({ title, location = "inbox" }: NewTask): Task | null {
    const trimmed = title.trim();
    if (!trimmed) return null;

    const first = firstOrder(tasks.toArray, location);
    // Every write sends the full record (see the spec's data module notes).
    const task: Task = {
      id: crypto.randomUUID(),
      title: trimmed,
      description: "",
      dueDate: null,
      completed: false,
      createdAt: new Date().toISOString(),
      location,
      order: generateKeyBetween(null, first),
      delegatedTo: null,
      archivedAt: null,
    };
    tasks.insert(task);
    return task;
  }

  return { createTask };
}

function firstOrder(all: Task[], location: Location): string | null {
  let first: string | null = null;
  for (const task of all) {
    if (task.location !== location || task.archivedAt !== null) continue;
    if (first === null || task.order < first) first = task.order;
  }
  return first;
}
