import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useInstall } from "@/lib/install-offer";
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

/** Shown only while the browser offers installation; there is no fallback where it doesn't. */
function InstallButton() {
  const install = useInstall();
  if (!install) return null;
  return (
    <Button
      variant="ghost"
      size="sm"
      className="text-primary hover:bg-primary/10"
      onClick={install}
    >
      <Download aria-hidden />
      {m.install_app()}
    </Button>
  );
}
