import { useDroppable } from "@dnd-kit/core";
import { type FormEvent, useId, useRef, useState } from "react";
import { CreationDialog } from "@/components/creation-dialog";
import { Kbd } from "@/components/kbd";
import { TaskCount } from "@/components/task-count";
import { TaskList } from "@/components/task-list";
import { Input } from "@/components/ui/input";
import { type Task, usePreferences } from "@/data";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

export function Inbox({ tasks }: { tasks: Task[] }) {
  const [title, setTitle] = useState("");
  /** The title handed to the creation dialog; null while it is closed. */
  const [draftTitle, setDraftTitle] = useState<string | null>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const headingId = useId();
  const { setNodeRef } = useDroppable({ id: "inbox" });
  const { hasMovedTask } = usePreferences();
  const hasTitle = title.trim() !== "";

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
      <form onSubmit={handleSubmit} className="relative">
        <Input
          ref={fieldRef}
          data-quick-add
          aria-label={m.quick_add_label()}
          placeholder={m.quick_add_placeholder()}
          autoComplete="off"
          enterKeyHint="done"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={cn(
            "h-11 rounded-xl border-transparent bg-background px-3.5 text-[15px] shadow-none md:text-[15px] dark:bg-background",
            hasTitle && "pr-11",
          )}
        />
        {/* Decorative: the field's label already says what Enter does. */}
        {hasTitle && (
          <Kbd
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-2.5 my-auto text-muted-foreground"
          >
            {m.key_enter_symbol()}
          </Kbd>
        )}
      </form>
      <TaskList location="inbox" tasks={tasks} />
      {tasks.length > 0 && !hasMovedTask && (
        <p className="text-center text-[13px] text-muted-foreground">{m.inbox_first_move_hint()}</p>
      )}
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
