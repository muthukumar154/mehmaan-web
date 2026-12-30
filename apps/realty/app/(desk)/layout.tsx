import { Suspense, type ReactNode } from "react";
import { RealtyShell } from "@realty/components/realty-shell";

/** Everything behind sign-in. */
export default function DeskLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="h-full bg-canvas" />}>
      <RealtyShell>{children}</RealtyShell>
    </Suspense>
  );
}
