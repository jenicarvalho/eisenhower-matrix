import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CalendarDays, Ellipsis, Trash2, UserRound } from "lucide-react";
import { createContext, type KeyboardEvent, use, useId, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isOverdue, type Location, type Task, useTaskActions } from "@/data";
import { formatDueDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

/** Opens a Task's edit dialog. Provided by the Board, which hosts the dialog. */
export const OpenTaskContext = createContext<(task: Task) => void>(() => {});

/**
 * A sortable list of Tasks. Its card (the Inbox or a Quadrant) is the drop target
 * for the list as a whole, so a Task can be dropped anywhere on it.
 */
export function TaskList({
  location,
  tasks,
  emptyHint,
}: {
  location: Location;
  tasks: Task[];
  emptyHint?: string;
}) {
  const ids = tasks.map((task) => task.id);

  return (
    <SortableContext id={location} items={ids} strategy={verticalListSortingStrategy}>
      <div className="flex min-h-14 flex-1 flex-col">
        {tasks.length === 0 ? (
          emptyHint && (
            <p className="px-1 py-6 text-center text-muted-foreground text-sm">{emptyHint}</p>
          )
        ) : (
          <ul className="flex flex-col gap-2">
            {tasks.map((task) => (
              <SortableTask key={task.id} task={task} />
            ))}
          </ul>
        )}
      </div>
    </SortableContext>
  );
}

function SortableTask({ task }: { task: Task }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, attributes: { roleDescription: m.drag_role_description() } });
  const titleId = useId();
  const detailsId = useId();
  const openTask = use(OpenTaskContext);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    listeners?.onKeyDown?.(event);
    // Space picks the card up; Enter opens it, unless it drops a dragged card.
    if (event.key === "Enter" && !isDragging && !event.defaultPrevented) {
      event.preventDefault();
      openTask(task);
    }
  }

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        transition,
      }}
      // While dragging, the card stays behind as the drop indicator.
      className={cn(
        "group relative rounded-xl",
        isDragging && "bg-primary/5 outline-[1.5px] outline-primary/50 outline-dashed",
      )}
    >
      {/* biome-ignore lint/a11y/useSemanticElements: a <button>'s native click on Space and Enter would fight the drag keys. */}
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        // dnd-kit sets these too; spelled out so they are visible here.
        role="button"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        // A click that didn't start a drag (the pointer barely moved) opens the Task.
        onClick={() => openTask(task)}
        // Named by its title alone; the badges join the drag instructions as its description.
        aria-labelledby={titleId}
        aria-describedby={`${attributes["aria-describedby"]} ${detailsId}`}
        className={cn(
          "cursor-grab touch-manipulation select-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-primary [-webkit-touch-callout:none]",
          isDragging && "invisible",
        )}
      >
        <TaskCard task={task} titleId={titleId} detailsId={detailsId} />
      </div>
      {!isDragging && <TaskMenu task={task} />}
    </li>
  );
}

/** The card's "…" menu, with Delete behind a confirmation. */
function TaskMenu({ task }: { task: Task }) {
  const { deleteTask } = useTaskActions();
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={m.task_actions({ title: task.title })}
          className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full text-muted-foreground opacity-0 outline-none transition-opacity hover:bg-muted focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-primary group-hover:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100"
        >
          <Ellipsis aria-hidden strokeWidth={1.5} className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
            <Trash2 aria-hidden strokeWidth={1.5} />
            {m.delete()}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogTitle>{m.delete_confirm_title()}</AlertDialogTitle>
          <AlertDialogDescription>
            {m.delete_confirm_body({ title: task.title })}
          </AlertDialogDescription>
          <div className="flex justify-end gap-2">
            <AlertDialogCancel asChild>
              <Button variant="ghost">{m.cancel()}</Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button variant="destructive" onClick={() => deleteTask(task.id)}>
                {m.delete()}
              </Button>
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** How a Task looks on screen. `lifted` is the copy that follows the pointer while dragging. */
export function TaskCard({
  task,
  lifted = false,
  titleId,
  detailsId,
}: {
  task: Task;
  lifted?: boolean;
  titleId?: string;
  detailsId?: string;
}) {
  const overdue = isOverdue(task);
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl bg-background py-2.5 pr-10 pl-3.5 text-[15px] leading-snug transition-colors",
        lifted && "cursor-grabbing bg-card shadow-lg ring-1 ring-black/5 dark:ring-white/10",
      )}
    >
      {/* Visual only until completing Tasks lands (#6), so it isn't announced as a control. */}
      <span
        aria-hidden
        className="mt-0.5 size-[18px] shrink-0 rounded-full border-[1.5px] border-muted-foreground/40"
      />
      <div className="grid min-w-0 gap-1">
        <span id={titleId} className="break-words">
          {task.title}
        </span>
        <div id={detailsId} className="flex flex-wrap items-center gap-x-3 gap-y-1 empty:hidden">
          {task.dueDate && (
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[13px] text-muted-foreground",
                overdue && "text-destructive",
              )}
            >
              <CalendarDays aria-hidden strokeWidth={1.5} className="size-3.5" />
              <span className="sr-only">
                {overdue
                  ? m.task_overdue_since({ date: formatDueDate(task.dueDate) })
                  : m.task_due_on({ date: formatDueDate(task.dueDate) })}
              </span>
              <span aria-hidden className={cn(overdue && "text-destructive")}>
                {formatDueDate(task.dueDate)}
              </span>
            </span>
          )}
          {/* Kept after leaving Delegate, but only shown there. */}
          {task.location === "delegate" && task.delegatedTo && (
            <span className="inline-flex min-w-0 items-center gap-1 text-[13px] text-muted-foreground">
              <UserRound aria-hidden strokeWidth={1.5} className="size-3.5 shrink-0" />
              <span className="sr-only">{m.task_delegated_to({ name: task.delegatedTo })}</span>
              <span aria-hidden className="truncate">
                {task.delegatedTo}
              </span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
