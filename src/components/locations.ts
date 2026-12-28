import { Ban, CalendarClock, Inbox, type LucideIcon, Users, Zap } from "lucide-react";
import type { Location, Quadrant, Task } from "@/data";
import { m } from "@/paraglide/messages.js";

/** The Tasks shown in each list, in order. */
export type Lists = Record<Location, Task[]>;

/** The Quadrants, in reading order: Do and Schedule on top, Delegate and Eliminate below. */
export const QUADRANTS: Quadrant[] = ["do", "schedule", "delegate", "eliminate"];

/** The Inbox and the Quadrants, in reading order. */
export const LOCATIONS: Location[] = ["inbox", ...QUADRANTS];

/** The on-screen name of the Inbox or a Quadrant, in the active locale. */
export const LOCATION_LABELS: Record<Location, () => string> = {
  inbox: m.inbox_title,
  do: m.quadrant_do,
  schedule: m.quadrant_schedule,
  delegate: m.quadrant_delegate,
  eliminate: m.quadrant_eliminate,
};

/**
 * The icon and color of the Inbox and each Quadrant, used wherever it is named. Quadrants use
 * their accent; the Inbox stays muted.
 */
export const LOCATION_STYLES: Record<Location, { Icon: LucideIcon; colorClassName: string }> = {
  inbox: { Icon: Inbox, colorClassName: "text-muted-foreground" },
  do: { Icon: Zap, colorClassName: "text-quadrant-do" },
  schedule: { Icon: CalendarClock, colorClassName: "text-quadrant-schedule" },
  delegate: { Icon: Users, colorClassName: "text-quadrant-delegate" },
  eliminate: { Icon: Ban, colorClassName: "text-quadrant-eliminate" },
};
