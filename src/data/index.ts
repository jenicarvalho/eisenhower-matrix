// The only entry point the UI uses for data. TanStack DB stays behind it.
export { type Answer, classify } from "./classification";
export {
  type EntryDetails,
  type EntryRequirement,
  missingForEntry,
  promptForEntry,
} from "./entry-rules";
export { resolveLocale } from "./locale";
export { isOverdue } from "./overdue";
export { usePreferenceActions, usePreferences } from "./preferences";
export { DataProvider } from "./provider";
export {
  isSortedByDate,
  type MoveTarget,
  positionByDueDate,
  type TaskDetails,
  useArchivedTasks,
  useCompletedCount,
  useTaskActions,
  useTasks,
} from "./tasks";
export type { Locale, Location, Preferences, Quadrant, Task, Theme } from "./types";
