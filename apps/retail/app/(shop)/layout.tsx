import { Suspense, type ReactNode } from "react";
import { ShopShell } from "@retail/components/shop-shell";

/** Everything behind sign-in. */
export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="h-full bg-canvas" />}>
      <ShopShell>{children}</ShopShell>
    </Suspense>
  );
}
