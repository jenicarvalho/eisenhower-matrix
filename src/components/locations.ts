import type { Location, Task } from "@/data";
import { m } from "@/paraglide/messages.js";

/** The Tasks shown in each list, in order. */
export type Lists = Record<Location, Task[]>;

/** Reading order, as laid out on screen: keyboard moves walk the lists in this order. */
export const LOCATIONS: Location[] = ["inbox", "do", "schedule", "delegate", "eliminate"];

/** The on-screen name of the Inbox or a Quadrant, in the active locale. */
export const LOCATION_LABELS: Record<Location, () => string> = {
  inbox: m.inbox_title,
  do: m.quadrant_do,
  schedule: m.quadrant_schedule,
  delegate: m.quadrant_delegate,
  eliminate: m.quadrant_eliminate,
};
