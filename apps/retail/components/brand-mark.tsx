import { Store } from "lucide-react";
import { BRAND } from "@retail/brand";

export function BrandMark() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-lg bg-brand text-white">
        <Store className="size-4" />
      </span>
      <span className="font-semibold tracking-tight">{BRAND.name}</span>
    </span>
  );
}
