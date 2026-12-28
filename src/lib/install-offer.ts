// The browser's offer to install the app (Chromium's beforeinstallprompt). It fires once
// per page load and may come before React mounts, and the language switch remounts the
// tree, so the offer is caught here at module load instead of in a component.
import { useSyncExternalStore } from "react";

/** Chromium's install offer; not in TypeScript's DOM lib. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const STANDALONE_QUERY = "(display-mode: standalone)";

let offer: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function setOffer(next: BeforeInstallPromptEvent | null) {
  offer = next;
  for (const listener of listeners) listener();
}

window.addEventListener("beforeinstallprompt", (event) => {
  // Already installed and running in its own window: nothing to offer.
  if (window.matchMedia(STANDALONE_QUERY).matches) return;
  // Keep the browser's own mini-infobar from showing; the Install button takes its place.
  event.preventDefault();
  setOffer(event as BeforeInstallPromptEvent);
});
window.addEventListener("appinstalled", () => setOffer(null));

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Shows the browser's install prompt, or null while the browser offers no installation.
 * An offer can be prompted only once: if the user dismisses it, the browser may offer
 * again later; if they accept, appinstalled follows.
 */
export function useInstall(): (() => void) | null {
  const current = useSyncExternalStore(subscribe, () => offer);
  if (!current) return null;
  return () => {
    setOffer(null);
    void current.prompt();
  };
}
