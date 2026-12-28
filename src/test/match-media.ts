// jsdom has no matchMedia. This stands in for the OS color-scheme setting and the
// display mode (browser tab or installed app), system boundaries, and lets a test
// flip the color scheme while the app is running.
type Listener = (event: MediaQueryListEvent) => void;

let dark = false;
let standalone = false;
const listeners = new Set<Listener>();

const DARK_QUERY = "(prefers-color-scheme: dark)";
const STANDALONE_QUERY = "(display-mode: standalone)";

export function installMatchMedia(options: { dark: boolean; standalone?: boolean }) {
  dark = options.dark;
  standalone = options.standalone ?? false;
  listeners.clear();
  window.matchMedia = (query: string) => {
    const mql = {
      media: query,
      get matches() {
        if (query === DARK_QUERY) return dark;
        if (query === STANDALONE_QUERY) return standalone;
        return false;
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
