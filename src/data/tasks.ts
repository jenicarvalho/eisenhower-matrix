import { and, eq, isNull, not, useLiveQuery } from "@tanstack/react-db";
import { generateKeyBetween } from "fractional-indexing";
import type { EntryDetails } from "./entry-rules";
import { usePreferenceActions } from "./preferences";
import { useStore } from "./provider";
import type { Location, Quadrant, Task } from "./types";

/**
 * Whether a Location lists its Tasks by due date rather than in manual order. Only Schedule
 * does: every Task there has a date, so the date says what comes first.
 */
export function isSortedByDate(location: Location): boolean {
  return location === "schedule";
}

/**
 * Unarchived Tasks in a Location: uncompleted first, then by manual order. Schedule sorts
 * by due date before that, nearest first, so manual order only breaks ties there.
 */
export function useTasks(location: Location): Task[] {
  const { tasks } = useStore();
  const { data } = useLiveQuery((q) => {
    let query = q
      .from({ task: tasks })
      .where(({ task }) => eq(task.location, location))
      .where(({ task }) => isNull(task.archivedAt))
      .orderBy(({ task }) => task.completed, "asc");
    if (isSortedByDate(location)) {
      // Date-only ISO strings sort chronologically.
      query = query.orderBy(({ task }) => task.dueDate, {
        direction: "asc",
        nulls: "last",
        stringSort: "lexical",
      });
    }
    return query.orderBy(({ task }) => task.order, { direction: "asc", stringSort: "lexical" });
  });
  return data;
}

/** The Archive: archived Tasks, newest-archived first. */
export function useArchivedTasks(): Task[] {
  const { tasks } = useStore();
  const { data } = useLiveQuery((q) =>
    q
      .from({ task: tasks })
      .where(({ task }) => not(isNull(task.archivedAt)))
      .orderBy(({ task }) => task.archivedAt, { direction: "desc", stringSort: "lexical" })
      // Tasks archived together share a timestamp; keep their order stable.
      .orderBy(({ task }) => task.order, { direction: "asc", stringSort: "lexical" }),
  );
  return data;
}

/** How many unarchived Tasks are completed, across every Location. */
export function useCompletedCount(): number {
  const { tasks } = useStore();
  const { data } = useLiveQuery((q) =>
    q
      .from({ task: tasks })
      .where(({ task }) => and(eq(task.completed, true), isNull(task.archivedAt))),
  );
  return data.length;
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

/**
 * Where `moveTask` puts a Task: a Location, between the Tasks rendered just above (`after`)
 * and just below (`before`) the drop position; null means the top or the bottom.
 */
export type MoveTarget = { location: Location; after: string | null; before: string | null };

/** The details of a Task the edit dialog changes. Omitted fields are kept. */
export type TaskDetails = Partial<Pick<Task, "title" | "description" | "dueDate" | "delegatedTo">>;

export function useTaskActions() {
  const { tasks } = useStore();
  const { markTaskMoved } = usePreferenceActions();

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
   * Moves a Task to a Location, between the Tasks it was dropped between (see `MoveTarget`).
   * Open and completed Tasks sort apart, so a drop on the other group's side lands at the
   * nearest edge of the Task's own group.
   * A list sorted by date ignores the neighbors and places the Task by its due date.
   * Only the moved Task's record is rewritten: its neighbors keep their order. `details`
   * are written with the move, for what the target Quadrant requires (see `missingForEntry`).
   */
  function moveTask(id: string, to: MoveTarget, details: Partial<EntryDetails> = {}) {
    const current = tasks.get(id);
    if (!current) return;
    // A list sorted by date places the Task by its date, wherever it was dropped. Ahead of
    // the others, so it comes first among Tasks due the same day, as `positionByDueDate` expects.
    const order = isSortedByDate(to.location)
      ? generateKeyBetween(null, firstOrder(tasks.toArray, to.location))
      : orderBetween(current, to);
    // Every write sends the full record (see the spec's data module notes).
    const next: Task = { ...current, ...details, location: to.location, order };
    tasks.update(id, (draft) => Object.assign(draft, next));
    // The user knows how to move Tasks now, so the Inbox stops hinting how.
    markTaskMoved();
  }

  /** The order for a Task dropped between two Tasks of a list in manual order. */
  function orderBetween(current: Task, to: MoveTarget) {
    const [above, below] = neighborsInGroup(
      asRendered(tasks.toArray, to.location).filter((task) => task.id !== current.id),
      current.completed,
      to.after ? tasks.get(to.after) : undefined,
      to.before ? tasks.get(to.before) : undefined,
    );
    return generateKeyBetween(above?.order ?? null, below?.order ?? null);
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

  /**
   * Completes or reopens a Task, and moves it to the end of its new group: the very bottom
   * of its list when completed, just above the completed Tasks when reopened.
   */
  function toggleCompleted(id: string) {
    const current = tasks.get(id);
    if (!current) return;
    // Each group sorts on its own, so an order after every other Task's ends either group.
    let last: string | null = null;
    for (const task of asRendered(tasks.toArray, current.location)) {
      if (task.id !== id && (last === null || task.order > last)) last = task.order;
    }
    // Every write sends the full record (see the spec's data module notes).
    const next: Task = {
      ...current,
      completed: !current.completed,
      order: generateKeyBetween(last, null),
    };
    tasks.update(id, (draft) => Object.assign(draft, next));
  }

  /** Archives the unarchived Tasks that match, keeping their Location for Restore. */
  function archiveWhere(matches: (task: Task) => boolean) {
    const archivedAt = new Date().toISOString();
    for (const current of tasks.toArray) {
      if (current.archivedAt !== null || !matches(current)) continue;
      // Every write sends the full record (see the spec's data module notes).
      const next: Task = { ...current, archivedAt };
      tasks.update(current.id, (draft) => Object.assign(draft, next));
    }
  }

  /** "Clear completed": archives every completed Task, in every Location. */
  function archiveCompleted() {
    archiveWhere((task) => task.completed);
  }

  /** "Archive all": archives every Task in a Quadrant, completed or not. */
  function archiveQuadrant(quadrant: Quadrant) {
    archiveWhere((task) => task.location === quadrant);
  }

  /** Takes a Task out of the Archive, back to the top of the Location it was archived from. */
  function restoreTask(id: string) {
    const current = tasks.get(id);
    if (!current || current.archivedAt === null) return;
    // Every write sends the full record (see the spec's data module notes).
    const next: Task = {
      ...current,
      archivedAt: null,
      order: generateKeyBetween(null, firstOrder(tasks.toArray, current.location)),
    };
    tasks.update(id, (draft) => Object.assign(draft, next));
  }

  /** Removes a Task for good. */
  function deleteTask(id: string) {
    if (tasks.has(id)) tasks.delete(id);
  }

  return {
    createTask,
    moveTask,
    updateTask,
    toggleCompleted,
    archiveCompleted,
    archiveQuadrant,
    restoreTask,
    deleteTask,
  };
}

function firstOrder(all: Task[], location: Location): string | null {
  let first: string | null = null;
  for (const task of unarchivedIn(all, location)) {
    if (first === null || task.order < first) first = task.order;
  }
  return first;
}

/** The Tasks of a Location that are not in the Archive, in no particular order. */
function unarchivedIn(all: Task[], location: Location): Task[] {
  return all.filter((task) => task.location === location && task.archivedAt === null);
}

/** The unarchived Tasks of a Location as they render (see `useTasks`). */
function asRendered(all: Task[], location: Location): Task[] {
  return unarchivedIn(all, location).sort((a, b) => compareRendered(location, a, b));
}

/**
 * How two Tasks of a Location compare as they render: the same order as `useTasks`, for
 * code that works out positions outside a live query.
 */
function compareRendered(location: Location, a: Task, b: Task): number {
  return (
    Number(a.completed) - Number(b.completed) ||
    (isSortedByDate(location) ? compareDueDates(a.dueDate, b.dueDate) : 0) ||
    compareStrings(a.order, b.order)
  );
}

/** Earlier dates first, and no date last. */
function compareDueDates(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  // Date-only ISO strings sort chronologically.
  return compareStrings(a, b);
}

/** Plain code-unit order, as the live queries' `stringSort: "lexical"`. */
function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Where `task` lands among `others` (a list sorted by date, as rendered, without it) when
 * it moves there. Coming from another list, it goes first among Tasks due the same day, as
 * `moveTask` places it; back in its own list, it returns to where it was.
 */
export function positionByDueDate(location: Location, others: Task[], task: Task): number {
  // An empty order sorts before any fractional index.
  const arriving = task.location === location ? task : { ...task, order: "" };
  const index = others.findIndex((other) => compareRendered(location, arriving, other) < 0);
  return index === -1 ? others.length : index;
}

/**
 * The Tasks to order a moved Task between, from the drop's neighbors in `others` (the
 * target list as rendered, without the moved Task), kept within the moved Task's group.
 * An open Task dropped among completed ones goes to the end of the open Tasks; a completed
 * Task dropped among open ones goes to the top of the completed Tasks.
 */
function neighborsInGroup(
  others: Task[],
  completed: boolean,
  above: Task | undefined,
  below: Task | undefined,
): [Task | undefined, Task | undefined] {
  if (completed) {
    if (below && !below.completed) return [undefined, others.find((task) => task.completed)];
    return [above?.completed ? above : undefined, below];
  }
  if (above?.completed) return [others.filter((task) => !task.completed).at(-1), undefined];
  return [above, below?.completed ? undefined : below];
}
