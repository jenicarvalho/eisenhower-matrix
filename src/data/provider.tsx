import { createContext, type ReactNode, use, useEffect, useState } from "react";
import { m } from "@/paraglide/messages.js";
import { openStore, type Store } from "./store";

const StoreContext = createContext<Store | null>(null);

/**
 * Opens the local database for as long as it is mounted and renders its
 * children once Tasks and Preferences have loaded.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let opened: Store | null = null;
    openStore().then(
      (ready) => {
        if (cancelled) {
          void ready.close();
          return;
        }
        opened = ready;
        setStore(ready);
      },
      (error: unknown) => {
        console.error(error);
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      void opened?.close();
    };
  }, []);

  if (failed) {
    return (
      <p role="alert" className="mx-auto max-w-md px-6 py-24 text-center text-muted-foreground">
        {m.storage_unavailable()}
      </p>
    );
  }
  if (!store) return null;
  return <StoreContext value={store}>{children}</StoreContext>;
}

export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error("useStore must be used inside <DataProvider>");
  return store;
}
