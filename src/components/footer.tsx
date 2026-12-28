import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages.js";

/** A discreet line saying where Tasks live, and Install when the browser offers it. */
export function Footer() {
  return (
    <footer className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] text-center text-[13px] text-muted-foreground sm:px-6">
      <p>{m.storage_notice()}</p>
      <InstallButton />
    </footer>
  );
}

/** Chromium's install offer; not in TypeScript's DOM lib. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

/** Shown only while the browser offers installation; there is no fallback where it doesn't. */
function InstallButton() {
  const [offer, setOffer] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onOffer = (event: Event) => {
      if (isStandalone()) return;
      // Keep the browser's own mini-infobar from showing; the button takes its place.
      event.preventDefault();
      setOffer(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setOffer(null);
    window.addEventListener("beforeinstallprompt", onOffer);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onOffer);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!offer) return null;

  return (
    <Button
      variant="ghost"
      size="sm"
      className="text-primary hover:bg-primary/10"
      onClick={() => {
        // An offer can be prompted only once. If the user dismisses it, the browser may
        // offer again later with a new beforeinstallprompt; if they accept, appinstalled follows.
        setOffer(null);
        void offer.prompt();
      }}
    >
      <Download aria-hidden />
      {m.install_app()}
    </Button>
  );
}

/** True when the app runs installed, in its own window rather than a browser tab. */
function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches;
}
