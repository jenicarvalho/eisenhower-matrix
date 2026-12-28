import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Location, Task } from "@/data";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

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

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        transition,
      }}
      // While dragging, the card stays behind as the drop indicator.
      className={cn(
        "rounded-xl",
        isDragging && "bg-primary/5 outline-[1.5px] outline-primary/50 outline-dashed",
      )}
    >
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        className={cn(
          "cursor-grab touch-manipulation select-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-primary [-webkit-touch-callout:none]",
          isDragging && "invisible",
        )}
      >
        <TaskCard task={task} />
      </div>
    </li>
  );
}

/** How a Task looks on screen. `lifted` is the copy that follows the pointer while dragging. */
export function TaskCard({ task, lifted = false }: { task: Task; lifted?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl bg-background px-3.5 py-2.5 text-[15px] leading-snug transition-colors",
        lifted && "cursor-grabbing bg-card shadow-lg ring-1 ring-black/5 dark:ring-white/10",
      )}
    >
      {/* Visual only until completing Tasks lands (#6), so it isn't announced as a control. */}
      <span
        aria-hidden
        className="mt-0.5 size-[18px] shrink-0 rounded-full border-[1.5px] border-muted-foreground/40"
      />
      <span className="min-w-0 break-words">{task.title}</span>
    </div>
  );
}
