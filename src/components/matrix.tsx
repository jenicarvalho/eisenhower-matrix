import { useId } from "react";
import { TaskList } from "@/components/task-list";
import { type Location, useTasks } from "@/data";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

type QuadrantLocation = Exclude<Location, "inbox">;

const QUADRANTS: { location: QuadrantLocation; label: () => string; dot: string }[] = [
  { location: "do", label: m.quadrant_do, dot: "bg-quadrant-do" },
  { location: "schedule", label: m.quadrant_schedule, dot: "bg-quadrant-schedule" },
  { location: "delegate", label: m.quadrant_delegate, dot: "bg-quadrant-delegate" },
  { location: "eliminate", label: m.quadrant_eliminate, dot: "bg-quadrant-eliminate" },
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
  dot,
}: {
  location: QuadrantLocation;
  label: () => string;
  dot: string;
}) {
  const tasks = useTasks(location);
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="flex min-h-56 flex-col gap-4 rounded-card bg-card p-5 text-card-foreground shadow-card"
    >
      <h2 id={headingId} className="flex items-center gap-2 font-semibold text-[17px]">
        <span aria-hidden className={cn("size-2.5 rounded-full", dot)} />
        {label()}
      </h2>
      <TaskList tasks={tasks} emptyHint={m.quadrant_empty()} />
    </section>
  );
}
