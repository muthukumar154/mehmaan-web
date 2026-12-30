import { Suspense, type ReactNode } from "react";
import { HotelsFrame } from "@/components/admin/hotel-list";

/** The list reads the selected slug from the URL in the browser. */
export default function ShopsLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <HotelsFrame>{children}</HotelsFrame>
    </Suspense>
  );
}
