import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useInstall } from "@/lib/install-offer";
import { m } from "@/paraglide/messages.js";

const REPO_URL = "https://github.com/jenicarvalho/eisenhower-matrix";

/** A discreet line saying where Tasks live, Install when the browser offers it, and the repo link. */
export function Footer() {
  return (
    <footer className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] text-center text-[13px] text-muted-foreground sm:px-6">
      <p>{m.storage_notice()}</p>
      <InstallButton />
      <a
        href={REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 outline-none transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <GitHubMark />
        {m.github_link()}
      </a>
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

/** GitHub's mark (Octicons `mark-github`). lucide-react no longer ships brand icons. */
function GitHubMark() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="currentColor" className="size-3.5 shrink-0">
      <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
    </svg>
  );
}
