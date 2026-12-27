import type { Task } from "@/data";

export function TaskList({ tasks, emptyHint }: { tasks: Task[]; emptyHint?: string }) {
  if (tasks.length === 0) {
    if (!emptyHint) return null;
    return <p className="px-1 py-6 text-center text-muted-foreground text-sm">{emptyHint}</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {tasks.map((task) => (
        <li
          key={task.id}
          className="rounded-xl bg-background px-3.5 py-2.5 text-[15px] leading-snug transition-colors"
        >
          {task.title}
        </li>
      ))}
    </ul>
  );
}
