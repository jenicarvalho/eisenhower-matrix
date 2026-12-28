import { Ban, CalendarClock, type LucideIcon, Users, Zap } from "lucide-react";
import { useId } from "react";
import { TaskCount } from "@/components/task-count";
import { TaskList } from "@/components/task-list";
import { type Quadrant as QuadrantLocation, useTasks } from "@/data";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

const QUADRANTS: {
  location: QuadrantLocation;
  label: () => string;
  Icon: LucideIcon;
  colorClassName: string;
}[] = [
  { location: "do", label: m.quadrant_do, Icon: Zap, colorClassName: "text-quadrant-do" },
  {
    location: "schedule",
    label: m.quadrant_schedule,
    Icon: CalendarClock,
    colorClassName: "text-quadrant-schedule",
  },
  {
    location: "delegate",
    label: m.quadrant_delegate,
    Icon: Users,
    colorClassName: "text-quadrant-delegate",
  },
  {
    location: "eliminate",
    label: m.quadrant_eliminate,
    Icon: Ban,
    colorClassName: "text-quadrant-eliminate",
  },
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
  Icon,
  colorClassName,
}: {
  location: QuadrantLocation;
  label: () => string;
  Icon: LucideIcon;
  colorClassName: string;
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
          <Icon aria-hidden className={cn("size-[18px]", colorClassName)} />
          {label()}
        </h2>
        <TaskCount count={tasks.length} />
      </div>
      <TaskList tasks={tasks} emptyHint={m.quadrant_empty()} />
    </section>
  );
}
