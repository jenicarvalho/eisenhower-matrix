// jsdom has no matchMedia. This stands in for the OS color-scheme setting,
// a system boundary, and lets a test flip it while the app is running.
type Listener = (event: MediaQueryListEvent) => void;

let dark = false;
const listeners = new Set<Listener>();

const DARK_QUERY = "(prefers-color-scheme: dark)";

export function installMatchMedia(options: { dark: boolean }) {
  dark = options.dark;
  listeners.clear();
  window.matchMedia = (query: string) => {
    const mql = {
      media: query,
      get matches() {
        return query === DARK_QUERY ? dark : false;
      },
      onchange: null,
      addEventListener: (_type: string, listener: Listener) => {
        if (query === DARK_QUERY) listeners.add(listener);
      },
      removeEventListener: (_type: string, listener: Listener) => {
        listeners.delete(listener);
      },
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    };
    return mql as unknown as MediaQueryList;
  };
}

export function setSystemDark(value: boolean) {
  dark = value;
  for (const listener of listeners) {
    listener({ matches: value, media: DARK_QUERY } as MediaQueryListEvent);
  }
}
