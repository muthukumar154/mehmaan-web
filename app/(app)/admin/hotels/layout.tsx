import { Suspense } from "react";
import { HotelsFrame } from "@/components/admin/hotel-list";

/** The list reads the selected slug from the URL in the browser. */
export default function HotelsLayout({ children }: LayoutProps<"/admin/hotels">) {
  return (
    <Suspense fallback={null}>
      <HotelsFrame>{children}</HotelsFrame>
    </Suspense>
  );
}
