import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** A key on the keyboard, drawn as a small keycap. */
export function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-border bg-muted px-1.5 font-medium font-sans text-[12px] text-foreground shadow-[0_1px_0_var(--color-border)]",
        className,
      )}
      {...props}
    />
  );
}
