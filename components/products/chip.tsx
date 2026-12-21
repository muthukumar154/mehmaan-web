import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "min-h-9 min-w-10 rounded-lg px-3 text-sm font-medium ring-1 transition",
        selected ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-700 ring-slate-200 hover:ring-slate-300",
      )}
    >
      {children}
    </button>
  );
}
