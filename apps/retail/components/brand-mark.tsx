import { Store } from "lucide-react";
import { BRAND } from "@retail/brand";

export function BrandIcon() {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand text-white">
      <Store className="size-4" />
    </span>
  );
}

export function BrandMark() {
  return (
    <span className="flex items-center gap-2.5">
      <BrandIcon />
      <span className="font-semibold tracking-tight">{BRAND.name}</span>
    </span>
  );
}
