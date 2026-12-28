import type { Location } from "@/data";
import { m } from "@/paraglide/messages.js";

/** The on-screen name of the Inbox or a Quadrant, in the active locale. */
export const LOCATION_LABELS: Record<Location, () => string> = {
  inbox: m.inbox_title,
  do: m.quadrant_do,
  schedule: m.quadrant_schedule,
  delegate: m.quadrant_delegate,
  eliminate: m.quadrant_eliminate,
};
