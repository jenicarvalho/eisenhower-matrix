// The only entry point the UI uses for data. TanStack DB stays behind it.
export { type Answer, classify } from "./classification";
export { usePreferenceActions, usePreferences } from "./preferences";
export { DataProvider } from "./provider";
export { type NewTask, useTaskActions, useTasks } from "./tasks";
export type { Locale, Location, Preferences, Quadrant, Task, Theme } from "./types";
