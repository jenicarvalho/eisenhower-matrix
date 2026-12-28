import { useId } from "react";
import { TaskCount } from "@/components/task-count";
import { TaskList } from "@/components/task-list";
import { type Quadrant as QuadrantLocation, useTasks } from "@/data";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

const QUADRANTS: { location: QuadrantLocation; label: () => string; dotClassName: string }[] = [
  { location: "do", label: m.quadrant_do, dotClassName: "bg-quadrant-do" },
  { location: "schedule", label: m.quadrant_schedule, dotClassName: "bg-quadrant-schedule" },
  { location: "delegate", label: m.quadrant_delegate, dotClassName: "bg-quadrant-delegate" },
  { location: "eliminate", label: m.quadrant_eliminate, dotClassName: "bg-quadrant-eliminate" },
];

export function Matrix() {
  return (
    <section aria-label={m.matrix_label()} className="grid gap-4 sm:grid-cols-2">
      {QUADRANTS.map((quadrant) => (
        <Quadrant key={quadrant.location} {...quadrant} />
      ))}
    </section>
  );
}

function Quadrant({
  location,
  label,
  dotClassName,
}: {
  location: QuadrantLocation;
  label: () => string;
  dotClassName: string;
}) {
  const tasks = useTasks(location);
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="flex min-h-56 flex-col gap-4 rounded-card bg-card p-5 text-card-foreground shadow-card"
    >
      <div className="flex items-center gap-2">
        <h2 id={headingId} className="flex items-center gap-2 font-semibold text-[17px]">
          <span aria-hidden className={cn("size-2.5 rounded-full", dotClassName)} />
          {label()}
        </h2>
        <TaskCount count={tasks.length} />
      </div>
      <TaskList tasks={tasks} emptyHint={m.quadrant_empty()} />
    </section>
  );
}
