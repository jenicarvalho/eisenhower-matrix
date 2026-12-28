import { Ban, CalendarClock, type LucideIcon, Users, Zap } from "lucide-react";
import type { Location, Quadrant, Task } from "@/data";
import { m } from "@/paraglide/messages.js";

/** The Tasks shown in each list, in order. */
export type Lists = Record<Location, Task[]>;

/** The Inbox and the Quadrants, in reading order. */
export const LOCATIONS: Location[] = ["inbox", "do", "schedule", "delegate", "eliminate"];

/** The Quadrants, in reading order: Do and Schedule on top, Delegate and Eliminate below. */
export const QUADRANTS: Quadrant[] = ["do", "schedule", "delegate", "eliminate"];

/** The on-screen name of the Inbox or a Quadrant, in the active locale. */
export const LOCATION_LABELS: Record<Location, () => string> = {
  inbox: m.inbox_title,
  do: m.quadrant_do,
  schedule: m.quadrant_schedule,
  delegate: m.quadrant_delegate,
  eliminate: m.quadrant_eliminate,
};

/** Each Quadrant's icon and accent color, used wherever the Quadrant is named. */
export const QUADRANT_STYLES: Record<Quadrant, { Icon: LucideIcon; colorClassName: string }> = {
  do: { Icon: Zap, colorClassName: "text-quadrant-do" },
  schedule: { Icon: CalendarClock, colorClassName: "text-quadrant-schedule" },
  delegate: { Icon: Users, colorClassName: "text-quadrant-delegate" },
  eliminate: { Icon: Ban, colorClassName: "text-quadrant-eliminate" },
};
