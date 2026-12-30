import {
  SortableContext,
  type SortingStrategy,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CalendarDays, Check, Ellipsis, Trash2, UserRound } from "lucide-react";
import {
  createContext,
  type FocusEvent,
  type KeyboardEvent,
  use,
  useId,
  useRef,
  useState,
} from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Kbd } from "@/components/kbd";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isOverdue, isSortedByDate, type Location, type Task, useTaskActions } from "@/data";
import { formatDueDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

/** Opens a Task's edit dialog. Provided by the Board, which hosts the dialog. */
export const OpenTaskContext = createContext<(task: Task) => void>(() => {});

/**
 * Keeps every card in place while a Task is dragged over the list, for a list sorted by
 * date: the dragged Task's date decides where it goes, not the pointer.
 */
const inPlace: SortingStrategy = () => null;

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
    <SortableContext
      id={location}
      items={ids}
      strategy={isSortedByDate(location) ? inPlace : verticalListSortingStrategy}
    >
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
  /** Whether the card has keyboard focus, which shows the "Space to move" hint. */
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  /**
   * A pointer is pressed on the card, so a focus now comes from that press, not the
   * keyboard. Cleared when the press ends too, so a press that never focuses the card
   * (a touch that scrolls) can't hide the hint from a later Tab.
   */
  const pressedRef = useRef(false);

  function handleFocus(event: FocusEvent<HTMLDivElement>) {
    setKeyboardFocus(!pressedRef.current && event.currentTarget.matches(":focus-visible"));
    pressedRef.current = false;
  }

  function releasePress() {
    pressedRef.current = false;
  }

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
      data-task-id={task.id}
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
        data-task-card
        onKeyDown={handleKeyDown}
        // Capture, so dnd-kit's own pointer listener still runs.
        onPointerDownCapture={() => {
          pressedRef.current = true;
        }}
        onPointerUpCapture={releasePress}
        onPointerCancelCapture={releasePress}
        onFocus={handleFocus}
        onBlur={() => {
          setKeyboardFocus(false);
          releasePress();
        }}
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
      {!isDragging && (
        <>
          <CompleteToggle task={task} />
          <TaskMenu task={task} />
          {keyboardFocus && <MoveHint />}
        </>
      )}
    </li>
  );
}

/**
 * "Space to move", on a card focused from the keyboard. Hidden from screen readers: the
 * card's drag instructions already tell them.
 */
function MoveHint() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute right-2 -bottom-2.5 z-10 inline-flex items-center gap-1 rounded-full bg-foreground py-0.5 pr-2 pl-0.5 text-[11px] text-background shadow-sm"
    >
      <Kbd className="h-4 min-w-4 rounded-full border-0 bg-background/20 px-1.5 text-[10px] text-background shadow-none">
        {m.key_space()}
      </Kbd>{" "}
      {m.task_move_hint()}
    </span>
  );
}

/**
 * The round checkbox. It sits over the card's circle rather than inside the card, so
 * ticking it neither opens the Task nor picks it up.
 */
function CompleteToggle({ task }: { task: Task }) {
  const { toggleCompleted } = useTaskActions();
  return (
    <input
      type="checkbox"
      checked={task.completed}
      onChange={() => toggleCompleted(task.id)}
      aria-label={m.task_complete({ title: task.title })}
      // Invisible itself: the card draws the circle underneath, and the ring shows focus.
      className="absolute top-2 left-2.5 size-[26px] cursor-pointer appearance-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary"
    />
  );
}

/** The card's "…" menu, with Delete behind a confirmation. */
function TaskMenu({ task }: { task: Task }) {
  const { deleteTask } = useTaskActions();
  const [confirming, setConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={triggerRef}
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
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={m.delete_confirm_title()}
        body={m.delete_confirm_body({ title: task.title })}
        confirmLabel={m.delete()}
        destructive
        onConfirm={() => deleteTask(task.id)}
        // The menu item that opened it is gone by then; the "…" button stays.
        returnFocusTo={triggerRef}
      />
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
  const dueDate = task.dueDate && formatDueDate(task.dueDate);
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl bg-background py-2.5 pr-10 pl-3.5 text-[15px] leading-snug transition-colors",
        lifted && "cursor-grabbing bg-card shadow-lg ring-1 ring-black/5 dark:ring-white/10",
      )}
    >
      {/* The look of the checkbox, which is laid over it (see CompleteToggle). */}
      <span
        aria-hidden
        className={cn(
          "mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px] transition-colors",
          task.completed
            ? "border-primary bg-primary text-primary-foreground"
            : "border-muted-foreground/40",
        )}
      >
        {task.completed && <Check aria-hidden strokeWidth={1.5} className="size-3" />}
      </span>
      <div className="grid min-w-0 gap-1">
        <span
          id={titleId}
          className={cn(
            "break-words transition-colors",
            task.completed && "text-muted-foreground line-through",
          )}
        >
          {task.title}
        </span>
        <div id={detailsId} className="flex flex-wrap items-center gap-x-3 gap-y-1 empty:hidden">
          {dueDate && (
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[13px]",
                overdue ? "text-destructive" : "text-muted-foreground",
              )}
            >
              <CalendarDays aria-hidden strokeWidth={1.5} className="size-3.5" />
              <span className="sr-only">
                {overdue
                  ? m.task_overdue_since({ date: dueDate })
                  : m.task_due_on({ date: dueDate })}
              </span>
              <span aria-hidden>{dueDate}</span>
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
