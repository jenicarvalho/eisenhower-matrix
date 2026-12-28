import { useDroppable } from "@dnd-kit/core";
import { type FormEvent, useId, useRef, useState } from "react";
import { CreationDialog } from "@/components/creation-dialog";
import { TaskCount } from "@/components/task-count";
import { TaskList } from "@/components/task-list";
import { Input } from "@/components/ui/input";
import type { Task } from "@/data";
import { m } from "@/paraglide/messages.js";

export function Inbox({ tasks }: { tasks: Task[] }) {
  const [title, setTitle] = useState("");
  /** The title handed to the creation dialog; null while it is closed. */
  const [draftTitle, setDraftTitle] = useState<string | null>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const headingId = useId();
  const { setNodeRef } = useDroppable({ id: "inbox" });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (title.trim()) setDraftTitle(title.trim());
  }

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-card bg-card p-5 text-card-foreground shadow-card"
    >
      <div className="flex items-baseline gap-2">
        <h2 id={headingId} className="font-semibold text-xl tracking-tight">
          {m.inbox_title()}
        </h2>
        <TaskCount count={tasks.length} />
      </div>
      <form onSubmit={handleSubmit}>
        <Input
          ref={fieldRef}
          aria-label={m.quick_add_label()}
          placeholder={m.quick_add_placeholder()}
          autoComplete="off"
          enterKeyHint="done"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="h-11 rounded-xl border-transparent bg-background px-3.5 text-[15px] shadow-none md:text-[15px] dark:bg-background"
        />
      </form>
      <TaskList location="inbox" tasks={tasks} />
      <CreationDialog
        draftTitle={draftTitle}
        onCreated={() => {
          setDraftTitle(null);
          setTitle("");
        }}
        onCancel={() => setDraftTitle(null)}
        returnFocusTo={fieldRef}
      />
    </section>
  );
}
