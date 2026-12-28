import type { Task } from "./types";

/** Today in local time, as a date-only `YYYY-MM-DD` string. */
export function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Overdue: the due date is before today (local time) and the Task is not completed. */
export function isOverdue(task: Pick<Task, "dueDate" | "completed">): boolean {
  // Date-only ISO strings sort chronologically.
  return task.dueDate !== null && !task.completed && task.dueDate < today();
}
