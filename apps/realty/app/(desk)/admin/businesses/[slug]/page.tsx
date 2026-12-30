import type { Metadata } from "next";
import { Suspense } from "react";
import { HotelDetail } from "@/components/admin/hotel-detail";

export const metadata: Metadata = { title: "Business configuration · Platform" };

/** Client-rendered from the session; the slug is read with useParams. */
export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={null}>
      <HotelDetail />
    </Suspense>
  );
}
