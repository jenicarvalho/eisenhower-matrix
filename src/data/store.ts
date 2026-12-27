import {
  createCollection,
  createIndexedDB,
  indexedDBCollectionOptions,
  localStorageCollectionOptions,
} from "@tanstack/react-db";
import type { Preferences, Task } from "./types";

const DB_NAME = "eisenhower-matrix";
const DB_VERSION = 1;
const TASKS_STORE = "tasks";

/** Read by the inline theme script in index.html before React mounts. */
export const PREFERENCES_STORAGE_KEY = "eisenhower-matrix:preferences";

export async function openStore() {
  const db = await createIndexedDB({ name: DB_NAME, version: DB_VERSION, stores: [TASKS_STORE] });

  const tasks = createCollection(
    indexedDBCollectionOptions<Task, string>({
      db,
      name: TASKS_STORE,
      getKey: (task) => task.id,
    }),
  );

  const preferences = createCollection(
    localStorageCollectionOptions<Preferences, string>({
      storageKey: PREFERENCES_STORAGE_KEY,
      getKey: (prefs) => prefs.id,
    }),
  );

  await Promise.all([tasks.preload(), preferences.preload()]);

  return {
    tasks,
    preferences,
    async close() {
      // The app is going away, so its live queries go with it.
      await Promise.all([
        tasks.cleanup({ dependents: true }),
        preferences.cleanup({ dependents: true }),
      ]);
      db.close();
    },
  };
}

export type Store = Awaited<ReturnType<typeof openStore>>;
