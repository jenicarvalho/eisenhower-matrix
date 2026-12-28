import { type FormEvent, useState } from "react";
import { DelegatedToField, DueDateField, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useEntryCheck } from "@/components/use-entry-check";
import { useReturnFocus } from "@/components/use-return-focus";
import { type Task, useTaskActions } from "@/data";
import { m } from "@/paraglide/messages.js";

/**
 * The dialog a click on a Task card opens. It is open while `task` is non-null. Closing it
 * hands focus back to the card.
 */
export function EditDialog({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const returnFocus = useReturnFocus({ taskId: task?.id });
  return (
    <Dialog open={task !== null} onOpenChange={(open) => open || onClose()}>
      <DialogContent aria-describedby={undefined} {...returnFocus}>
        <DialogTitle>{m.edit_title()}</DialogTitle>
        {/* Keyed by Task, so reopening starts from its stored values. */}
        {task && <EditForm key={task.id} task={task} onSaved={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function EditForm({ task, onSaved }: { task: Task; onSaved: () => void }) {
  const { updateTask } = useTaskActions();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [dueDate, setDueDate] = useState(task.dueDate ?? "");
  const [delegatedTo, setDelegatedTo] = useState(task.delegatedTo ?? "");
  // The Task stays where it is, so the rules of its own Quadrant apply: a Schedule Task
  // can't lose its due date, nor a Delegate Task its "Delegated to".
  const entry = useEntryCheck();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    const details = { dueDate: dueDate || null, delegatedTo: delegatedTo.trim() || null };
    if (!entry.check(task.location, details)) return;
    updateTask(task.id, {
      title,
      description,
      dueDate: details.dueDate,
      // Hidden outside Delegate, where the stored value is kept as it is.
      ...(task.location === "delegate" && { delegatedTo: details.delegatedTo }),
    });
    onSaved();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5">
      <div className="grid gap-4">
        <Field label={m.field_title()}>
          {(control) => (
            <Input
              {...control}
              autoComplete="off"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="h-10 rounded-xl"
            />
          )}
        </Field>
        <Field label={m.field_description()} optional>
          {(control) => (
            <Textarea
              {...control}
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="rounded-xl"
            />
          )}
        </Field>
        <DueDateField
          value={dueDate}
          onChange={(value) => {
            setDueDate(value);
            entry.clear();
          }}
          optional={task.location !== "schedule"}
          error={entry.errorFor("dueDate")}
          inputRef={entry.dueDateRef}
        />
        {task.location === "delegate" && (
          <DelegatedToField
            value={delegatedTo}
            onChange={(value) => {
              setDelegatedTo(value);
              entry.clear();
            }}
            error={entry.errorFor("delegatedTo")}
            inputRef={entry.delegatedToRef}
          />
        )}
      </div>
      <div className="flex justify-end gap-2">
        <DialogClose asChild>
          <Button variant="ghost">{m.cancel()}</Button>
        </DialogClose>
        <Button type="submit" disabled={!title.trim()}>
          {m.save()}
        </Button>
      </div>
    </form>
  );
}
