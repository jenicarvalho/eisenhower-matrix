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
          className="flex items-start gap-3 rounded-xl bg-background px-3.5 py-2.5 text-[15px] leading-snug transition-colors"
        >
          {/* Visual only until completing Tasks lands (#6), so it isn't announced as a control. */}
          <span
            aria-hidden
            className="mt-0.5 size-[18px] shrink-0 rounded-full border-[1.5px] border-muted-foreground/40"
          />
          <span className="min-w-0 break-words">{task.title}</span>
        </li>
      ))}
    </ul>
  );
}
