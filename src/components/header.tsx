import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

/** Scroll distance after which the large title has collapsed into the bar. */
const COLLAPSE_AT = 56;

export function Header() {
  const collapsed = useScrolledPast(COLLAPSE_AT);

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
              "font-semibold text-[17px] tracking-tight transition-opacity duration-300",
              collapsed ? "opacity-100" : "opacity-0",
            )}
          >
            {m.app_name()}
          </span>
          <ThemeToggle />
        </div>
      </div>
      <header className="mx-auto max-w-6xl px-4 pt-4 pb-8 sm:px-6 sm:pt-8">
        <h1 className="font-bold text-4xl tracking-tight sm:text-5xl">{m.app_name()}</h1>
        <p className="mt-2 text-lg text-muted-foreground sm:text-xl">{m.app_tagline()}</p>
      </header>
    </>
  );
}

function useScrolledPast(threshold: number) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const update = () => setPast(window.scrollY > threshold);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [threshold]);
  return past;
}
