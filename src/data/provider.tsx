import { createContext, type ReactNode, use, useEffect, useState } from "react";
import { openStore, type Store } from "./store";

const StoreContext = createContext<Store | null>(null);

/**
 * Opens the local database for as long as it is mounted and renders its
 * children once Tasks and Preferences have loaded.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store | null>(null);

  useEffect(() => {
    let cancelled = false;
    let opened: Store | null = null;
    openStore().then((s) => {
      if (cancelled) {
        void s.close();
        return;
      }
      opened = s;
      setStore(s);
    });
    return () => {
      cancelled = true;
      void opened?.close();
    };
  }, []);

  if (!store) return null;
  return <StoreContext value={store}>{children}</StoreContext>;
}

export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error("useStore must be used inside <DataProvider>");
  return store;
}
