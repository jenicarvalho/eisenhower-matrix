import { type FormEvent, useId, useState } from "react";
import { TaskList } from "@/components/task-list";
import { Input } from "@/components/ui/input";
import { useTaskActions, useTasks } from "@/data";
import { m } from "@/paraglide/messages.js";

export function Inbox() {
  const tasks = useTasks("inbox");
  const { createTask } = useTaskActions();
  const [title, setTitle] = useState("");
  const headingId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (createTask({ title })) setTitle("");
  }

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-card bg-card p-5 text-card-foreground shadow-card"
    >
      <h2 id={headingId} className="font-semibold text-xl tracking-tight">
        {m.inbox_title()}
      </h2>
      <form onSubmit={handleSubmit}>
        <Input
          aria-label={m.quick_add_label()}
          placeholder={m.quick_add_placeholder()}
          autoComplete="off"
          enterKeyHint="done"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="h-11 rounded-xl border-transparent bg-background px-3.5 text-[15px] shadow-none md:text-[15px] dark:bg-background"
        />
      </form>
      <TaskList tasks={tasks} emptyHint={m.inbox_empty()} />
    </section>
  );
}
