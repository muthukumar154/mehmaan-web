import { cn } from "@/lib/utils";

/** The modern Mehmaan AI logo (brand/mehmaan-modern*.svg). */
export function Logo({ className, iconOnly = false }: { className?: string; iconOnly?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static SVG, no optimisation needed
    <img
      src={iconOnly ? "/brand/icon.svg" : "/brand/logo.svg"}
      alt="Mehmaan AI"
      className={cn(iconOnly ? "size-8" : "h-8 w-auto", className)}
    />
  );
}
