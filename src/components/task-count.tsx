import { m } from "@/paraglide/messages.js";

/** The number of Tasks in a list: a bare number on screen, "2 tasks" for screen readers. */
export function TaskCount({ count }: { count: number }) {
  return (
    <span className="ml-auto text-muted-foreground text-sm tabular-nums">
      <span aria-hidden>{count}</span>
      <span className="sr-only">{m.task_count({ count })}</span>
    </span>
  );
}
