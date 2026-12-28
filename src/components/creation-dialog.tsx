import { Inbox } from "lucide-react";
import { type FormEvent, type RefObject, useId, useState } from "react";
import { DelegatedToField, DueDateField, Field } from "@/components/field";
import { LOCATION_LABELS, QUADRANT_STYLES } from "@/components/locations";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useEntryCheck } from "@/components/use-entry-check";
import { type Answer, classify, type Location, useTaskActions } from "@/data";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

/**
 * The dialog the quick-add opens on Enter. It is open while `draftTitle` (the text typed so
 * far) is non-null. `onCreated` runs after a Task is saved; `onCancel` on Cancel, Esc or a
 * click outside. Either way, focus goes back to `returnFocusTo` so several Tasks can be added
 * in a row.
 */
export function CreationDialog({
  draftTitle,
  onCreated,
  onCancel,
  returnFocusTo,
}: {
  draftTitle: string | null;
  onCreated: () => void;
  onCancel: () => void;
  returnFocusTo: RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog open={draftTitle !== null} onOpenChange={(open) => open || onCancel()}>
      {/* No description: the fields are labelled, and Radix would otherwise warn. */}
      <DialogContent
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusTo.current?.focus();
        }}
      >
        <DialogTitle>{m.creation_title()}</DialogTitle>
        {draftTitle !== null && <CreationForm initialTitle={draftTitle} onCreated={onCreated} />}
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
  const [delegatedTo, setDelegatedTo] = useState("");
  const entry = useEntryCheck();
  const location = classify(urgent, important);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const details = { dueDate: dueDate || null, delegatedTo: delegatedTo.trim() || null };
    if (!entry.check(location, details)) return;
    // "Delegated to" is asked only for Delegate, so a value typed before changing the
    // answers isn't kept.
    if (location !== "delegate") details.delegatedTo = null;
    if (createTask({ title, location, description, ...details })) onCreated();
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
              rows={2}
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
          optional={location !== "schedule"}
          error={entry.errorFor("dueDate")}
          inputRef={entry.dueDateRef}
        />
      </div>
      <Question label={m.question_urgent()} value={urgent} onChange={setUrgent} />
      <Question label={m.question_important()} value={important} onChange={setImportant} />
      <ClassificationPreview location={location} />
      {location === "delegate" && (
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

const ANSWERS: { value: Answer; label: () => string }[] = [
  { value: "yes", label: m.answer_yes },
  { value: "no", label: m.answer_no },
  { value: "skip", label: m.answer_skip },
];

/** A Yes / No / Skip question. Once answered, one answer always stays selected. */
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

/**
 * Where the answers send the Task. It reads the same resolved Location that decides the extra
 * fields and the save, so the three always agree. A polite status region that stays mounted,
 * so screen readers announce each change of destination.
 */
function ClassificationPreview({ location }: { location: Location }) {
  const { Icon, colorClassName } =
    location === "inbox"
      ? { Icon: Inbox, colorClassName: "text-muted-foreground" }
      : QUADRANT_STYLES[location];
  return (
    <p
      role="status"
      aria-live="polite"
      className="-mt-2 flex items-center gap-2 text-[13px] text-muted-foreground"
    >
      <Icon aria-hidden strokeWidth={1.5} className={cn("size-4 shrink-0", colorClassName)} />
      {location === "inbox"
        ? m.preview_stays_in_inbox()
        : m.preview_goes_to({ quadrant: LOCATION_LABELS[location]() })}
    </p>
  );
}
