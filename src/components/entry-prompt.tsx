import { type FormEvent, useState } from "react";
import { DelegatedToField, DueDateField } from "@/components/field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useEntryCheck } from "@/components/use-entry-check";
import { useReturnFocus } from "@/components/use-return-focus";
import type { EntryDetails, EntryRequirement, Task } from "@/data";
import { m } from "@/paraglide/messages.js";

const PROMPTS = {
  dueDate: { title: m.prompt_schedule_title, body: m.prompt_schedule_body, location: "schedule" },
  delegatedTo: {
    title: m.prompt_delegate_title,
    body: m.prompt_delegate_body,
    location: "delegate",
  },
} as const;

/**
 * Asks for what a Quadrant requires when a Task is dropped into it without it (see
 * `missingForEntry`). Open while `need` is non-null. `onConfirm` gets the details to write
 * with the move; `onCancel` (Cancel, Esc or a click outside) means the move is undone.
 */
export function EntryPrompt({
  task,
  need,
  onConfirm,
  onCancel,
}: {
  task: Task | null;
  need: EntryRequirement | null;
  onConfirm: (details: Partial<EntryDetails>) => void;
  onCancel: () => void;
}) {
  const prompt = need && PROMPTS[need];
  // Back to the Task's card, wherever the move left it.
  const returnFocus = useReturnFocus({ taskId: task?.id });
  return (
    <Dialog open={prompt !== null} onOpenChange={(open) => open || onCancel()}>
      <DialogContent {...returnFocus}>
        {prompt && task && need && (
          <>
            <DialogTitle>{prompt.title()}</DialogTitle>
            <DialogDescription>{prompt.body()}</DialogDescription>
            <EntryForm key={task.id} task={task} need={need} onConfirm={onConfirm} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function EntryForm({
  task,
  need,
  onConfirm,
}: {
  task: Task;
  need: EntryRequirement;
  onConfirm: (details: Partial<EntryDetails>) => void;
}) {
  const [value, setValue] = useState((need === "dueDate" ? task.dueDate : task.delegatedTo) ?? "");
  const entry = useEntryCheck();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const details =
      need === "dueDate" ? { dueDate: value || null } : { delegatedTo: value.trim() || null };
    if (!entry.check(PROMPTS[need].location, { ...task, ...details })) return;
    onConfirm(details);
  }

  function handleChange(next: string) {
    setValue(next);
    entry.clear();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5">
      {need === "dueDate" ? (
        <DueDateField
          value={value}
          onChange={handleChange}
          optional={false}
          error={entry.errorFor("dueDate")}
          inputRef={entry.dueDateRef}
        />
      ) : (
        <DelegatedToField
          value={value}
          onChange={handleChange}
          error={entry.errorFor("delegatedTo")}
          inputRef={entry.delegatedToRef}
        />
      )}
      <div className="flex justify-end gap-2">
        <DialogClose asChild>
          <Button variant="ghost">{m.cancel()}</Button>
        </DialogClose>
        <Button type="submit">{m.move()}</Button>
      </div>
    </form>
  );
}
