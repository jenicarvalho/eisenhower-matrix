import { CircleHelp, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { m } from "@/paraglide/messages.js";

const ICON_BUTTON =
  "grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary";

/**
 * The header's help button and the "How to use" dialog it opens. The `?` key opens it too,
 * unless focus is in a text field, another dialog is open or a Task is being moved. Closing it
 * hands focus back to whatever had it, whichever way it was opened.
 */
export function HelpDialog() {
  const [open, setOpen] = useState(false);
  const returnFocusTo = useRef<HTMLElement | null>(null);

  function changeOpen(next: boolean) {
    if (next) returnFocusTo.current = focusedElement();
    setOpen(next);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "?" || event.defaultPrevented) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTextField(event.target) || isDialogOpen() || isMovingTask()) return;
      event.preventDefault();
      // As changeOpen(true), inlined: the ref and setter are stable, so the listener is too.
      returnFocusTo.current = focusedElement();
      setOpen(true);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger aria-label={m.help_title()} title={m.help_title()} className={ICON_BUTTON}>
        <CircleHelp aria-hidden className="size-[18px]" />
      </DialogTrigger>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto"
        onCloseAutoFocus={(event) => {
          const target = returnFocusTo.current;
          returnFocusTo.current = null;
          if (target?.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <div className="flex items-start gap-3">
          <div className="grid flex-1 gap-4">
            <DialogTitle>{m.help_title()}</DialogTitle>
            <DialogDescription>{m.help_description()}</DialogDescription>
          </div>
          <DialogClose aria-label={m.close()} className={`${ICON_BUTTON} -mt-1 -mr-2`}>
            <X aria-hidden className="size-[18px]" />
          </DialogClose>
        </div>
        <Section title={m.help_mouse()}>
          <p>{m.help_mouse_body()}</p>
        </Section>
        <Section title={m.help_touch()}>
          <p>{m.help_touch_body()}</p>
        </Section>
        <Section title={m.help_keyboard()}>
          <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-2.5">
            <KeyRow keys={[m.key_tab()]}>{m.help_key_focus()}</KeyRow>
            <KeyRow keys={[m.key_space()]}>{m.help_key_pick_up()}</KeyRow>
            <KeyRow keys={[m.key_up(), m.key_down()]}>{m.help_key_up_down()}</KeyRow>
            <KeyRow keys={[m.key_left(), m.key_right()]}>{m.help_key_left_right()}</KeyRow>
            <KeyRow keys={[m.key_space(), m.key_enter()]}>{m.help_key_drop()}</KeyRow>
            <KeyRow keys={[m.key_esc()]}>{m.help_key_cancel()}</KeyRow>
            <KeyRow keys={[m.key_enter()]}>{m.help_key_quick_add()}</KeyRow>
          </dl>
        </Section>
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2 text-[15px] leading-snug">
      <h3 className="font-semibold text-[17px] tracking-tight">{title}</h3>
      {children}
    </section>
  );
}

function KeyRow({ keys, children }: { keys: string[]; children: ReactNode }) {
  return (
    <>
      <dt className="flex flex-wrap gap-1">
        {keys.map((key) => (
          <kbd
            key={key}
            className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-border bg-muted px-1.5 font-medium font-sans text-[12px] text-foreground shadow-[0_1px_0_var(--color-border)]"
          >
            {key}
          </kbd>
        ))}
      </dt>
      <dd>{children}</dd>
    </>
  );
}

function focusedElement() {
  return document.activeElement instanceof HTMLElement ? document.activeElement : null;
}

/** Where `?` is typed, or picks an option: text inputs, text areas, selects, editable content. */
function isTextField(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.matches("textarea, select")) return true;
  return target instanceof HTMLInputElement && !NON_TEXT_INPUTS.has(target.type);
}

const NON_TEXT_INPUTS = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

/** dnd-kit marks the Task being moved with the keyboard as pressed; its keys still drive it. */
function isMovingTask() {
  return document.activeElement?.matches('[aria-pressed="true"]') ?? false;
}

function isDialogOpen() {
  return document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;
}
