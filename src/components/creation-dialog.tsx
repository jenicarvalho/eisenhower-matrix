import { type FormEvent, type ReactNode, type RefObject, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type Answer, classify, useTaskActions } from "@/data";
import { m } from "@/paraglide/messages.js";

/**
 * The dialog the quick-add opens on Enter. `title` is the text typed so far; null keeps it
 * closed. `onCreated` runs after a Task is saved, `onCancel` on Cancel or Esc. Either way,
 * focus goes back to `returnFocusTo` so several Tasks can be added in a row.
 */
export function CreationDialog({
  title,
  onCreated,
  onCancel,
  returnFocusTo,
}: {
  title: string | null;
  onCreated: () => void;
  onCancel: () => void;
  returnFocusTo: RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog open={title !== null} onOpenChange={(open) => open || onCancel()}>
      {/* No description: the fields are labelled, and Radix would otherwise warn. */}
      <DialogContent
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusTo.current?.focus();
        }}
      >
        <DialogTitle>{m.creation_title()}</DialogTitle>
        {title !== null && <CreationForm initialTitle={title} onCreated={onCreated} />}
      </DialogContent>
    </Dialog>
  );
}

function CreationForm({
  initialTitle,
  onCreated,
}: {
  initialTitle: string;
  onCreated: () => void;
}) {
  const { createTask } = useTaskActions();
  const [title, setTitle] = useState(initialTitle);
  const [urgent, setUrgent] = useState<Answer>("skip");
  const [important, setImportant] = useState<Answer>("skip");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const titleId = useId();
  const descriptionId = useId();
  const dueDateId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const location = classify(urgent, important);
    if (createTask({ title, location, description, dueDate })) onCreated();
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-5">
      <div className="grid gap-4">
        <Field id={titleId} label={m.field_title()}>
          <Input
            id={titleId}
            autoComplete="off"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="h-10 rounded-xl"
          />
        </Field>
        <Field id={descriptionId} label={m.field_description()} optional>
          <Textarea
            id={descriptionId}
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="rounded-xl"
          />
        </Field>
        <Field id={dueDateId} label={m.field_due_date()} optional>
          <Input
            id={dueDateId}
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            className="h-10 w-fit rounded-xl"
          />
        </Field>
      </div>
      <Question label={m.question_urgent()} value={urgent} onChange={setUrgent} />
      <Question label={m.question_important()} value={important} onChange={setImportant} />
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

function Field({
  id,
  label,
  optional = false,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="font-medium text-muted-foreground text-sm">
          {label}
        </label>
        {optional && (
          <span aria-hidden className="text-muted-foreground/70 text-xs">
            {m.optional()}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

const ANSWERS: { value: Answer; label: () => string }[] = [
  { value: "yes", label: m.answer_yes },
  { value: "no", label: m.answer_no },
  { value: "skip", label: m.answer_skip },
];

/** A Yes / No / Skip question. One answer is always selected; Skip is the default. */
function Question({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Answer;
  onChange: (answer: Answer) => void;
}) {
  const labelId = useId();
  return (
    <div className="flex items-center justify-between gap-4">
      <span id={labelId} className="font-medium text-[15px]">
        {label}
      </span>
      <ToggleGroup
        type="single"
        aria-labelledby={labelId}
        value={value}
        onValueChange={(next) => {
          // Clicking the selected answer would clear it; keep one selected.
          const answer = ANSWERS.find((a) => a.value === next);
          if (answer) onChange(answer.value);
        }}
        className="rounded-full bg-muted p-0.5"
      >
        {ANSWERS.map((answer) => (
          <ToggleGroupItem
            key={answer.value}
            value={answer.value}
            className="h-8 rounded-full! px-3.5 text-[13px] data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-card"
          >
            {answer.label()}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
