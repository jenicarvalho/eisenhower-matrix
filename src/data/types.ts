export type Quadrant = "do" | "schedule" | "delegate" | "eliminate";
export type Location = "inbox" | Quadrant;

export type Task = {
  id: string;
  title: string;
  description: string;
  dueDate: string | null;
  completed: boolean;
  createdAt: string;
  location: Location;
  order: string;
  delegatedTo: string | null;
  archivedAt: string | null;
};

export type Theme = "light" | "dark" | "system";
export type Locale = "en" | "pt-BR" | "it";

export type Preferences = {
  id: typeof PREFERENCES_ID;
  theme: Theme;
  locale: Locale | null;
  /** Whether the user has ever moved a Task. Until then, the Inbox hints how. */
  hasMovedTask: boolean;
};

export const PREFERENCES_ID = "preferences";
