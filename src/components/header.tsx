import { ListChecks } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { ArchivePanel } from "@/components/archive-panel";
import { HelpDialog } from "@/components/help-dialog";
import { LanguageSelect } from "@/components/locale";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { useCompletedCount, useTaskActions } from "@/data";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

/** Height of the sticky bar (h-12). */
const BAR_HEIGHT = 48;

export function Header() {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const collapsed = useScrolledUnder(titleRef, BAR_HEIGHT);

  return (
    <>
      <div
        className={cn(
          "sticky top-0 z-20 border-b transition-[background-color,border-color,backdrop-filter] duration-300",
          collapsed
            ? "border-border bg-bar backdrop-blur-xl backdrop-saturate-150"
            : "border-transparent bg-transparent",
        )}
      >
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <span
            aria-hidden
            className={cn(
              "min-w-0 truncate font-semibold text-[17px] tracking-tight transition-opacity duration-300",
              collapsed ? "opacity-100" : "opacity-0",
            )}
          >
            {m.app_name()}
          </span>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <ClearCompleted />
            <ArchivePanel />
            <LanguageSelect />
            <ThemeToggle />
            <HelpDialog />
          </div>
        </div>
      </div>
      <header className="mx-auto max-w-6xl px-4 pt-4 pb-8 sm:px-6 sm:pt-8">
        <h1 ref={titleRef} className="font-bold text-4xl tracking-tight sm:text-5xl">
          {m.app_name()}
        </h1>
        <p className="mt-2 text-lg text-muted-foreground sm:text-xl">{m.app_tagline()}</p>
      </header>
    </>
  );
}

/** Archives every completed Task. Disabled while there is none. Icon-only on narrow screens. */
function ClearCompleted() {
  const completed = useCompletedCount();
  const { archiveCompleted } = useTaskActions();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={completed === 0}
      onClick={archiveCompleted}
      title={m.clear_completed()}
      className="text-primary hover:bg-primary/10 max-sm:size-8 max-sm:px-0"
    >
      {/* On narrow screens the bar has only room for the icon; the label stays for screen readers. */}
      <ListChecks aria-hidden className="size-[18px] sm:hidden" />
      <span className="max-sm:sr-only">{m.clear_completed()}</span>
    </Button>
  );
}

/** True once the element's bottom edge has scrolled up under the sticky bar. */
function useScrolledUnder(ref: RefObject<HTMLElement | null>, barHeight: number) {
  const [under, setUnder] = useState(false);
  useEffect(() => {
    const update = () => {
      const element = ref.current;
      setUnder(
        window.scrollY > 0 && !!element && element.getBoundingClientRect().bottom <= barHeight,
      );
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [ref, barHeight]);
  return under;
}
