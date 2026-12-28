import { type RefObject, useRef } from "react";

/** Where focus goes back to, in order, as worked out when the dialog opens. */
type ReturnPlan = {
  /** What had focus, or what the caller named. */
  opener: HTMLElement | null;
  /** The Task it belongs to, then the Tasks below and above it in its list. */
  taskIds: string[];
  /** Whether it sits inside another dialog, whose focus trap must not be left. */
  nested: boolean;
};

/**
 * Hands focus back when a dialog opened without a trigger closes. Radix returns focus to a
 * dialog's trigger, so without one it is lost on the page body. Spread the result on the
 * dialog's content.
 *
 * Focus goes back to `opener`, or else to the card of the Task the dialog is about, or else
 * to what had focus when it opened. When that is gone and belonged to a Task: to that
 * Task's card wherever it is now, then to the card that took its place or the one above,
 * then to the quick-add.
 */
export function useReturnFocus({
  opener,
  taskId,
}: {
  /** For when what had focus is gone by the time the dialog opens, such as a menu item. */
  opener?: RefObject<HTMLElement | null>;
  taskId?: string;
}) {
  const plan = useRef<ReturnPlan | null>(null);

  return {
    onOpenAutoFocus() {
      // Runs before Radix moves focus into the dialog, so this is still what had it.
      const element = opener?.current ?? (taskId ? findTaskCard(taskId) : null) ?? focusedElement();
      const id = element?.closest<HTMLElement>("[data-task-id]")?.dataset.taskId ?? taskId;
      plan.current = {
        opener: element,
        taskIds: id ? [id, ...neighborIds(id)] : [],
        nested: element?.closest('[role="dialog"], [role="alertdialog"]') != null,
      };
    },
    onCloseAutoFocus(event: Event) {
      const current = plan.current;
      plan.current = null;
      const target = current && destination(current);
      if (!target) return;
      event.preventDefault();
      target.focus();
    },
  };
}

function destination({ opener, taskIds, nested }: ReturnPlan): HTMLElement | null {
  if (opener && canTakeFocus(opener)) return opener;
  if (nested || taskIds.length === 0) return null;
  for (const id of taskIds) {
    const card = findTaskCard(id);
    if (card) return card;
  }
  return document.querySelector<HTMLElement>("[data-quick-add]");
}

/** The card a Task list renders for a Task (see `SortableTask`). */
function findTaskCard(taskId: string) {
  return document.querySelector<HTMLElement>(`[data-task-id="${taskId}"] [data-task-card]`);
}

/** The Tasks below and above a Task in its list, in that order. */
function neighborIds(taskId: string) {
  const item = document.querySelector<HTMLElement>(`[data-task-id="${taskId}"]`);
  return [item?.nextElementSibling, item?.previousElementSibling]
    .map((sibling) => (sibling instanceof HTMLElement ? sibling.dataset.taskId : undefined))
    .filter((id) => id !== undefined);
}

/** Still on the page and not disabled, so `focus()` lands. */
function canTakeFocus(element: HTMLElement) {
  return element.isConnected && !element.matches(":disabled");
}

function focusedElement() {
  const element = document.activeElement;
  return element instanceof HTMLElement && element !== document.body ? element : null;
}
