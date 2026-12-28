import { useDroppable } from "@dnd-kit/core";
import { useId, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { type Lists, LOCATION_LABELS, QUADRANT_STYLES, QUADRANTS } from "@/components/locations";
import { TaskCount } from "@/components/task-count";
import { TaskList } from "@/components/task-list";
import { Button } from "@/components/ui/button";
import { type Quadrant as QuadrantLocation, type Task, useTaskActions } from "@/data";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

export function Matrix({ lists }: { lists: Lists }) {
  return (
    <section aria-label={m.matrix_label()} className="grid gap-4 sm:grid-cols-2">
      {QUADRANTS.map((location) => (
        <Quadrant key={location} location={location} tasks={lists[location]} />
      ))}
    </section>
  );
}

function Quadrant({ location, tasks }: { location: QuadrantLocation; tasks: Task[] }) {
  const { Icon, colorClassName } = QUADRANT_STYLES[location];
  const headingId = useId();
  const { setNodeRef } = useDroppable({ id: location });

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={headingId}
      className="flex min-h-56 flex-col gap-4 rounded-card bg-card p-5 text-card-foreground shadow-card"
    >
      <div className="flex items-center gap-2">
        <h2 id={headingId} className="flex items-center gap-2 font-semibold text-[17px]">
          <Icon aria-hidden className={cn("size-[18px]", colorClassName)} />
          {LOCATION_LABELS[location]()}
        </h2>
        <TaskCount count={tasks.length} />
        {location === "eliminate" && <ArchiveAll quadrant={location} count={tasks.length} />}
      </div>
      <TaskList location={location} tasks={tasks} emptyHint={m.quadrant_empty()} />
    </section>
  );
}

/** Archives every Task in the Quadrant after confirming. Disabled while it is empty. */
function ArchiveAll({ quadrant, count }: { quadrant: QuadrantLocation; count: number }) {
  const { archiveQuadrant } = useTaskActions();
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        disabled={count === 0}
        onClick={() => setConfirming(true)}
        className="-my-1.5 -mr-2 text-primary hover:bg-primary/10"
      >
        {m.archive_all()}
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={m.archive_all_confirm_title()}
        body={m.archive_all_confirm_body({ count, list: LOCATION_LABELS[quadrant]() })}
        confirmLabel={m.archive_all()}
        onConfirm={() => archiveQuadrant(quadrant)}
      />
    </>
  );
}
