import { Archive, ArchiveRestore, Trash2, X } from "lucide-react";
import { useId, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { LOCATION_LABELS } from "@/components/locations";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { type Task, useArchivedTasks, useTaskActions } from "@/data";
import { m } from "@/paraglide/messages.js";

/** The header button that opens the Archive, a side sheet of archived Tasks. */
export function ArchivePanel() {
  const archived = useArchivedTasks();

  return (
    <Sheet>
      <SheetTrigger
        aria-label={m.archive_title()}
        title={m.archive_title()}
        className="grid size-8 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Archive aria-hidden className="size-[18px]" />
      </SheetTrigger>
      <SheetContent>
        <div className="flex items-start gap-3">
          <div className="grid flex-1 gap-1">
            <SheetTitle>{m.archive_title()}</SheetTitle>
            <SheetDescription>{m.archive_description()}</SheetDescription>
          </div>
          <SheetClose aria-label={m.close()} className={`${ROW_BUTTON} -mt-1 -mr-2`}>
            <X aria-hidden className="size-[18px]" />
          </SheetClose>
        </div>
        {archived.length === 0 ? (
          <div className="grid flex-1 place-content-center gap-3 px-6 pb-16 text-center">
            <Archive aria-hidden className="mx-auto size-10 text-muted-foreground/60" />
            <p className="font-semibold text-[17px]">{m.archive_empty_title()}</p>
            <p className="text-muted-foreground text-sm">{m.archive_empty_body()}</p>
          </div>
        ) : (
          <ul className="-mx-2 flex flex-col gap-1 overflow-y-auto">
            {archived.map((task) => (
              <ArchivedTask key={task.id} task={task} />
            ))}
          </ul>
        )}
      </SheetContent>
    </Sheet>
  );
}

const ROW_BUTTON =
  "grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary";

/** An archived Task, with Restore and, behind a confirmation, permanent Delete. */
function ArchivedTask({ task }: { task: Task }) {
  const titleId = useId();
  const originId = useId();
  const { restoreTask, deleteTask } = useTaskActions();
  const [confirming, setConfirming] = useState(false);

  return (
    <li
      aria-labelledby={titleId}
      aria-describedby={originId}
      className="flex items-center gap-3 rounded-xl px-2 py-2.5"
    >
      <div className="grid min-w-0 flex-1 gap-0.5">
        <span id={titleId} className="break-words text-[15px] leading-snug">
          {task.title}
        </span>
        <span id={originId} className="text-[13px] text-muted-foreground">
          {m.archive_origin({ list: LOCATION_LABELS[task.location]() })}
        </span>
      </div>
      <button
        type="button"
        aria-label={m.restore_task({ title: task.title })}
        title={m.restore()}
        onClick={() => restoreTask(task.id)}
        className={`${ROW_BUTTON} hover:text-primary`}
      >
        <ArchiveRestore aria-hidden className="size-[18px]" />
      </button>
      <button
        type="button"
        aria-label={m.delete_permanently({ title: task.title })}
        title={m.delete()}
        onClick={() => setConfirming(true)}
        className={`${ROW_BUTTON} hover:text-destructive`}
      >
        <Trash2 aria-hidden className="size-[18px]" />
      </button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={m.delete_confirm_title()}
        body={m.delete_confirm_body({ title: task.title })}
        confirmLabel={m.delete()}
        destructive
        onConfirm={() => deleteTask(task.id)}
      />
    </li>
  );
}
