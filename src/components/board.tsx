import {
  type Announcements,
  type ClientRect,
  type CollisionDetection,
  closestCenter,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardCode,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  type PointerSensorOptions,
  pointerWithin,
  TouchSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { type PointerEvent, useRef, useState } from "react";
import { EditDialog } from "@/components/edit-dialog";
import { EntryPrompt } from "@/components/entry-prompt";
import { Inbox } from "@/components/inbox";
import { Kbd } from "@/components/kbd";
import { type Lists, LOCATION_LABELS, LOCATIONS } from "@/components/locations";
import { Matrix } from "@/components/matrix";
import { OpenTaskContext, TaskCard } from "@/components/task-list";
import {
  type EntryRequirement,
  isSortedByDate,
  type Location,
  type MoveTarget,
  positionByDueDate,
  promptForEntry,
  type Task,
  useTaskActions,
  useTasks,
} from "@/data";
import { m } from "@/paraglide/messages.js";

/** A place a Task can be dropped: a list and an index in it. */
type Spot = { location: Location; index: number };

/**
 * A Spot as the announcements and the move status put it: "position 2 of 3 in Do", or
 * just "in Schedule" when there is no position to name yet (see `landing`).
 */
type Place = { list: string; at: { position: number; count: number } | null };

function isLocation(id: UniqueIdentifier): id is Location {
  return (LOCATIONS as UniqueIdentifier[]).includes(id);
}

/** The list a droppable belongs to: a list's own id, or the list holding a Task. */
function locate(lists: Lists, id: UniqueIdentifier): Location | null {
  if (isLocation(id)) return id;
  return LOCATIONS.find((location) => lists[location].some((task) => task.id === id)) ?? null;
}

/**
 * Where the dragged Task lands if it is dropped over `overId` now, and the other
 * Tasks of that list in order. Over a Task of its own list, it takes that Task's
 * place, as the sortable list shows it; over a list, it goes to the end. A list
 * sorted by date keeps the Task where it is in it, or else puts it at its date. A
 * Task arriving without a date has no place there until the entry prompt asks for
 * one, so it waits at the end and `placed` is false.
 */
function landing(lists: Lists, task: Task, overId: UniqueIdentifier) {
  const location = locate(lists, overId);
  if (!location) return null;
  const list = lists[location];
  const others = list.filter((other) => other.id !== task.id);
  const at = (id: UniqueIdentifier) => list.findIndex((other) => other.id === id);
  if (!isSortedByDate(location)) {
    const index = isLocation(overId) ? others.length : at(overId);
    return { location, index, others, placed: true };
  }
  // Once there, the Task already sits at its date (see `handleDragOver`).
  const there = others.length < list.length;
  const index = there ? at(task.id) : positionByDueDate(location, others, task);
  return { location, index, others, placed: task.location === location || task.dueDate !== null };
}

/**
 * The droppable to report as "over" so that the dragged Task lands on `spot` (see
 * `landing`): the Task now at that index, or the list itself to land at its end.
 */
function overFor(lists: Lists, spot: Spot): UniqueIdentifier {
  return lists[spot.location][spot.index]?.id ?? spot.location;
}

/** What each drag event announces, with the Task's position or, without one, its list. */
const ANNOUNCED = {
  pickedUp: { placed: m.drag_picked_up, unplaced: m.drag_picked_up_unplaced },
  moved: { placed: m.drag_moved, unplaced: m.drag_moved_unplaced },
  dropped: { placed: m.drag_dropped, unplaced: m.drag_dropped_unplaced },
};

/** Where a list sits on screen. */
type Box = Pick<ClientRect, "top" | "left" | "bottom" | "right">;

/** How far, in pixels, a list may overlap and still count as lying in a direction (sub-pixel rounding). */
const TOLERANCE = 1;

/**
 * The list nearest to `from` in the direction of an arrow key, judged from where the
 * lists are on screen. Up and Down only go to a list that shares part of the column,
 * so they walk a stack and stop at the foot of a column. Left and Right prefer a list
 * that shares part of the row, and otherwise take the nearest list on that side (from
 * the bottom row of the Matrix, Left still reaches the Inbox column).
 */
function neighbor(code: string, from: Location, boxes: Map<Location, Box>): Location | null {
  const origin = boxes.get(from);
  if (!origin) return null;
  const horizontal = code === KeyboardCode.Left || code === KeyboardCode.Right;
  let best: { location: Location; rank: Rank } | null = null;
  for (const [location, box] of boxes) {
    if (location === from) continue;
    const gap = {
      [KeyboardCode.Right]: box.left - origin.right,
      [KeyboardCode.Left]: origin.left - box.right,
      [KeyboardCode.Down]: box.top - origin.bottom,
      [KeyboardCode.Up]: origin.top - box.bottom,
    }[code];
    if (gap === undefined || gap < -TOLERANCE) continue;
    const overlaps = horizontal
      ? box.top < origin.bottom && origin.top < box.bottom
      : box.left < origin.right && origin.left < box.right;
    if (!overlaps && !horizontal) continue;
    const offset = horizontal ? Math.abs(box.top - origin.top) : Math.abs(box.left - origin.left);
    const rank: Rank = [overlaps ? 0 : 1, gap, offset];
    if (!best || ranksBefore(rank, best.rank)) best = { location, rank };
  }
  return best?.location ?? null;
}

/**
 * How close a list is in a direction, best first: sharing the row or column, then the
 * gap to it, then how far its near edge is from lining up.
 */
type Rank = [apart: 0 | 1, gap: number, offset: number];

/** Whether one list ranks before another, comparing each part of their rank in turn. */
function ranksBefore(a: Rank, b: Rank) {
  for (const [index, part] of a.entries()) {
    const other = b[index] as number;
    if (part !== other) return part < other;
  }
  return false;
}

/**
 * The spot an arrow key moves to. Up and Down step one position and, at either end,
 * flow into the list above (at its end) or below (at its start). In a list sorted by
 * date, they go straight to the list above or below. Left and Right jump
 * to the list beside it, at the same position or the end of that list.
 */
function step(
  code: string,
  from: Spot,
  count: number,
  lists: Lists,
  boxes: Map<Location, Box>,
): Spot | null {
  // A list sorted by date has no positions to step through: its date places the Task.
  if (!isSortedByDate(from.location)) {
    if (code === KeyboardCode.Down && from.index < count - 1) {
      return { ...from, index: from.index + 1 };
    }
    if (code === KeyboardCode.Up && from.index > 0) return { ...from, index: from.index - 1 };
  }
  const location = neighbor(code, from.location, boxes);
  if (!location) return null;
  const length = lists[location].length;
  switch (code) {
    case KeyboardCode.Down:
      return { location, index: 0 };
    case KeyboardCode.Up:
      return { location, index: length };
    default:
      return { location, index: Math.min(from.index, length) };
  }
}

/** Where each list is on screen. A list that takes up no space isn't on screen. */
function listBoxes(rects: Map<UniqueIdentifier, ClientRect>) {
  const boxes = new Map<Location, Box>();
  for (const location of LOCATIONS) {
    const rect = rects.get(location);
    if (rect && (rect.width > 0 || rect.height > 0)) boxes.set(location, rect);
  }
  return boxes;
}

/** Mouse and pen. Touch is left to the TouchSensor, so a swipe still scrolls the page. */
class MouseAndPenSensor extends PointerSensor {
  static activators = [
    {
      eventName: "onPointerDown" as const,
      handler: ({ nativeEvent: event }: PointerEvent, { onActivation }: PointerSensorOptions) => {
        if (!event.isPrimary || event.button !== 0 || event.pointerType === "touch") return false;
        onActivation?.({ event });
        return true;
      },
    },
  ];
}

/** The Inbox and the Matrix, with Tasks draggable between and within their lists. */
export function Board() {
  const live: Lists = {
    inbox: useTasks("inbox"),
    do: useTasks("do"),
    schedule: useTasks("schedule"),
    delegate: useTasks("delegate"),
    eliminate: useTasks("eliminate"),
  };
  const { moveTask } = useTaskActions();
  /** While dragging: the dragged Task and the lists as they will look if it is dropped now. */
  const [drag, setDrag] = useState<{ task: Task; lists: Lists } | null>(null);
  // dnd-kit reports drag events before React re-renders, so handlers read the latest
  // state here. It outlives the drag on purpose: the drop and cancel announcements
  // run after their handlers and still need the dragged Task.
  const dragRef = useRef(drag);
  /** A drop waiting on the entry prompt: the move, and the lists as they look with it done. */
  const [pending, setPending] = useState<{
    task: Task;
    lists: Lists;
    to: MoveTarget;
    need: EntryRequirement;
  } | null>(null);
  /** While dragging with the keyboard: what the Task is over. Pointer drags leave it null. */
  const keyboardOverRef = useRef<UniqueIdentifier | null>(null);
  /** While dragging with the keyboard: where the Task lands, as last announced. */
  const [moveStatus, setMoveStatus] = useState<Place | null>(null);

  function setDragState(next: typeof drag) {
    dragRef.current = next;
    setDrag(next);
  }

  // Arrow keys follow the lists as they are laid out on screen, on any screen width.
  // Only whole lists are compared, never cards, so a move stays predictable while the
  // cards reflow around the dragged Task.
  const moveWithKeyboard: KeyboardCoordinateGetter = (event, { context, currentCoordinates }) => {
    const current = dragRef.current;
    const over = keyboardOverRef.current;
    const from = current && over != null && landing(current.lists, current.task, over);
    if (!from) return undefined;
    const boxes = listBoxes(context.droppableRects);
    const to = step(event.code, from, from.others.length + 1, current.lists, boxes);
    if (!to) return undefined;
    event.preventDefault();
    const target = overFor(current.lists, to);
    keyboardOverRef.current = target;
    // Move the lifted card onto its target; the collision check below decides the drop.
    const rect = context.droppableRects.get(target);
    return rect ? { x: rect.left, y: rect.top } : { ...currentCoordinates };
  };

  const detectCollisions: CollisionDetection = (args) => {
    if (keyboardOverRef.current != null) return [{ id: keyboardOverRef.current }];
    // Mouse and touch: the list under the pointer (or, between cards, the nearest
    // one, so a drop always lands where the indicator shows), then its closest Task.
    const { droppableContainers } = args;
    const lists = droppableContainers.filter((container) => isLocation(container.id));
    const [list] = [
      ...pointerWithin({ ...args, droppableContainers: lists }),
      ...closestCenter({ ...args, droppableContainers: lists }),
    ];
    if (!list) return [];
    const tasks = droppableContainers.filter(
      (container) => container.data.current?.sortable?.containerId === list.id,
    );
    return tasks.length > 0 ? closestCenter({ ...args, droppableContainers: tasks }) : [list];
  };

  const sensors = useSensors(
    useSensor(MouseAndPenSensor, { activationConstraint: { distance: 6 } }),
    // Hold to drag, so a quick swipe over a card still scrolls the page.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: moveWithKeyboard,
      keyboardCodes: {
        start: [KeyboardCode.Space],
        cancel: [KeyboardCode.Esc],
        end: [KeyboardCode.Space, KeyboardCode.Enter],
      },
    }),
  );

  function handleDragStart({ active, activatorEvent }: DragStartEvent) {
    const location = locate(live, active.id);
    const task = location && live[location].find((candidate) => candidate.id === active.id);
    if (!task) return;
    keyboardOverRef.current = activatorEvent instanceof KeyboardEvent ? active.id : null;
    setDragState({ task, lists: live });
  }

  function handleDragOver({ active, over }: DragOverEvent) {
    const current = dragRef.current;
    if (!current || !over) return;
    const from = locate(current.lists, active.id);
    const to = locate(current.lists, over.id);
    // Within one list, the sortable list shifts the Tasks on its own.
    if (!from || !to || from === to) return;

    const spot = landing(current.lists, current.task, over.id);
    if (!spot) return;
    const target = current.lists[to];
    const translated = active.rect.current.translated;
    // A list sorted by date has already placed the Task at its date.
    const draggedPastMidpoint =
      !isSortedByDate(to) &&
      keyboardOverRef.current == null &&
      !isLocation(over.id) &&
      translated &&
      translated.top > over.rect.top + over.rect.height / 2;
    const index = draggedPastMidpoint ? spot.index + 1 : spot.index;
    setDragState({
      task: current.task,
      lists: {
        ...current.lists,
        [from]: current.lists[from].filter((task) => task.id !== active.id),
        [to]: [...target.slice(0, index), current.task, ...target.slice(index)],
      },
    });
    // The Task now sits where the keyboard put it, so it is over itself.
    if (keyboardOverRef.current != null) keyboardOverRef.current = active.id;
  }

  function handleDragEnd({ over }: DragEndEvent) {
    const current = dragRef.current;
    setDrag(null);
    setMoveStatus(null);
    keyboardOverRef.current = null;
    if (!current || !over) return;
    const { task } = current;
    const spot = landing(current.lists, task, over.id);
    if (!spot) return;

    // Within a list sorted by date, there is no other place to drop the Task in.
    const unmoved =
      spot.location === task.location &&
      (isSortedByDate(spot.location) ||
        live[task.location].findIndex((candidate) => candidate.id === task.id) === spot.index);
    if (unmoved) return;
    const to = {
      location: spot.location,
      after: spot.others[spot.index - 1]?.id ?? null,
      before: spot.others[spot.index]?.id ?? null,
    };
    // Entering a Quadrant that asks for a detail first: keep showing the Task where it was
    // dropped while the prompt is open.
    const need = promptForEntry(task.location, spot.location, task);
    if (need) setPending({ task, lists: current.lists, to, need });
    else moveTask(task.id, to);
  }

  function handleDragCancel() {
    setDrag(null);
    setMoveStatus(null);
    keyboardOverRef.current = null;
  }

  /** The last position announced, so a move that changes nothing isn't announced again. */
  const announcedRef = useRef("");

  /**
   * Where the dragged Task lands if it is dropped over `overId` now. With `onlyIfMoved`,
   * nothing when that is where it was last announced.
   */
  function placeFor(overId: UniqueIdentifier, { onlyIfMoved = false } = {}): Place | undefined {
    const current = dragRef.current;
    const spot = current && landing(current.lists, current.task, overId);
    if (!spot) return undefined;
    const position = `${spot.location}:${spot.index}`;
    if (onlyIfMoved && position === announcedRef.current) return undefined;
    announcedRef.current = position;
    return {
      list: LOCATION_LABELS[spot.location](),
      at: spot.placed ? { position: spot.index + 1, count: spot.others.length + 1 } : null,
    };
  }

  /** The announcement for the dragged Task at `place`, with or without its position. */
  function describe(event: keyof typeof ANNOUNCED, place: Place | undefined) {
    const task = dragRef.current?.task;
    if (!task || !place) return undefined;
    const { placed, unplaced } = ANNOUNCED[event];
    const { list, at } = place;
    return at ? placed({ title: task.title, list, ...at }) : unplaced({ title: task.title, list });
  }

  /**
   * Shows `place` on screen while the Task is moved with the keyboard. It is the place
   * just announced, so what is seen and what is heard never disagree.
   */
  function showOnScreen(place: Place | undefined) {
    if (place && keyboardOverRef.current != null) setMoveStatus(place);
    return place;
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => describe("pickedUp", showOnScreen(placeFor(active.id))),
    onDragOver: ({ over }) =>
      over ? describe("moved", showOnScreen(placeFor(over.id, { onlyIfMoved: true }))) : undefined,
    onDragEnd: ({ over }) => (over ? describe("dropped", placeFor(over.id)) : undefined),
    onDragCancel: () => {
      const task = dragRef.current?.task;
      return task
        ? m.drag_cancelled({ title: task.title, list: LOCATION_LABELS[task.location]() })
        : undefined;
    },
  };

  const lists = drag?.lists ?? pending?.lists ?? live;
  /** The Task whose edit dialog is open; looked up live so it closes if the Task goes away. */
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId
    ? (LOCATIONS.flatMap((location) => live[location]).find((task) => task.id === editingId) ??
      null)
    : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={detectCollisions}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: m.drag_instructions() },
      }}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <OpenTaskContext value={(task) => setEditingId(task.id)}>
        <main className="mx-auto grid max-w-6xl items-start gap-4 px-4 pb-16 sm:px-6 lg:grid-cols-[minmax(280px,340px)_1fr]">
          <Inbox tasks={lists.inbox} />
          <Matrix lists={lists} />
        </main>
      </OpenTaskContext>
      <EditDialog task={editing} onClose={() => setEditingId(null)} />
      <EntryPrompt
        task={pending?.task ?? null}
        need={pending?.need ?? null}
        onConfirm={(details) => {
          if (pending) moveTask(pending.task.id, pending.to, details);
          setPending(null);
        }}
        // The Task goes back to where it came from: the live lists never moved it.
        onCancel={() => setPending(null)}
      />
      <DragOverlay>{drag ? <TaskCard task={drag.task} lifted /> : null}</DragOverlay>
      {moveStatus && <MoveStatus place={moveStatus} />}
    </DndContext>
  );
}

/**
 * The strip shown while a Task is moved with the keyboard: where it lands and the keys
 * that move it. Hidden from screen readers, and not a live region: they hear the same
 * thing from the drag announcements.
 */
function MoveStatus({ place }: { place: Place }) {
  const keys: [keys: string[], label: string][] = [
    [[m.key_up(), m.key_down()], m.drag_status_move()],
    [[m.key_left(), m.key_right()], m.drag_status_change_list()],
    [[m.key_space(), m.key_enter()], m.drag_status_drop()],
    [[m.key_esc()], m.drag_status_cancel()],
  ];
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto flex w-fit max-w-[calc(100vw-2rem)] flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-2xl bg-card/85 px-4 py-2.5 text-[13px] shadow-lg ring-1 ring-black/5 backdrop-blur-xl backdrop-saturate-150 dark:ring-white/10"
    >
      <span className="font-medium text-[14px]">
        {place.at
          ? m.drag_status({ list: place.list, ...place.at })
          : m.drag_status_unplaced(place)}
      </span>
      {keys.map(([group, label]) => (
        <span key={label} className="inline-flex items-center gap-1.5 text-muted-foreground">
          {group.map((key) => (
            <Kbd key={key} className="h-5 min-w-5 text-[11px]">
              {key}
            </Kbd>
          ))}
          {label}
        </span>
      ))}
    </div>
  );
}
