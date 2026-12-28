import { useRef } from "react";

/** Where focus can go back to, worked out when the dialog opens. */
type Way = {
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
 * Focus goes back to what had it when the dialog opened (or to `opener`, when that isn't
 * what the user acted on, such as a menu item that is gone by then). Failing that, and for
 * a Task card: to that Task's card wherever it is now, then to the card that took its place
 * or the one above, then to the quick-add.
 */
export function useReturnFocus({
  opener,
  taskId,
}: {
  opener?: () => HTMLElement | null;
  /** The Task the dialog is about, when what had focus may not tell. */
  taskId?: string | null;
} = {}) {
  const way = useRef<Way | null>(null);

  return {
    onOpenAutoFocus() {
      // Runs before Radix moves focus into the dialog, so this is still what had it.
      const element = opener?.() ?? focusedElement();
      const id = element?.closest<HTMLElement>("[data-task-id]")?.dataset.taskId ?? taskId;
      way.current = {
        opener: element,
        taskIds: id ? [id, ...neighborIds(id)] : [],
        nested: element?.closest('[role="dialog"], [role="alertdialog"]') != null,
      };
    },
    onCloseAutoFocus(event: Event) {
      const current = way.current;
      way.current = null;
      const target = current && destination(current);
      if (!target) return;
      event.preventDefault();
      target.focus();
    },
  };
}

function destination({ opener, taskIds, nested }: Way): HTMLElement | null {
  if (opener && focusable(opener)) return opener;
  if (nested || taskIds.length === 0) return null;
  for (const id of taskIds) {
    const card = document.querySelector<HTMLElement>(`[data-task-id="${id}"] [data-task-card]`);
    if (card) return card;
  }
  return document.querySelector<HTMLElement>("[data-quick-add]");
}

/** The Tasks below and above a Task in its list, in that order. */
function neighborIds(taskId: string) {
  const item = document.querySelector<HTMLElement>(`[data-task-id="${taskId}"]`);
  return [item?.nextElementSibling, item?.previousElementSibling]
    .map((sibling) => (sibling instanceof HTMLElement ? sibling.dataset.taskId : undefined))
    .filter((id) => id !== undefined);
}

function focusable(element: HTMLElement) {
  return element.isConnected && !element.matches(":disabled");
}

function focusedElement() {
  const element = document.activeElement;
  return element instanceof HTMLElement && element !== document.body ? element : null;
}
