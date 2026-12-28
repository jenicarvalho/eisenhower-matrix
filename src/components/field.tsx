import { type ReactNode, type Ref, useId } from "react";
import { Input } from "@/components/ui/input";
import { m } from "@/paraglide/messages.js";

/**
 * A labelled form field, marked "Optional" when it may be left empty. `error` shows under
 * it and is announced; `children` receives the ids to wire the control with.
 */
export function Field({
  label,
  optional = false,
  error,
  children,
}: {
  label: string;
  optional?: boolean;
  error?: string | null;
  children: (control: {
    id: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const id = useId();
  const errorId = useId();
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
      {children(error ? { id, "aria-invalid": true, "aria-describedby": errorId } : { id })}
      {error && (
        <p id={errorId} role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}

/** The due-date field, a native date picker holding a `YYYY-MM-DD` string ("" for none). */
export function DueDateField({
  value,
  onChange,
  optional = true,
  error,
  inputRef,
}: {
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
  error?: string | null;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <Field label={m.field_due_date()} optional={optional} error={error}>
      {(control) => (
        <Input
          {...control}
          ref={inputRef}
          type="date"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 w-fit rounded-xl"
        />
      )}
    </Field>
  );
}

/** The "Delegated to" field. Shown only where it is required: for Delegate Tasks. */
export function DelegatedToField({
  value,
  onChange,
  error,
  inputRef,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <Field label={m.field_delegated_to()} error={error}>
      {(control) => (
        <Input
          {...control}
          ref={inputRef}
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 rounded-xl"
        />
      )}
    </Field>
  );
}

/** The message for a missing entry requirement (see `missingForEntry`). */
export const REQUIRED_MESSAGES = {
  dueDate: m.due_date_required,
  delegatedTo: m.delegated_to_required,
} as const;
