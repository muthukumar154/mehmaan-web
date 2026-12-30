import type { Metadata } from "next";
import { NoHotelSelected } from "@/components/admin/hotel-detail";

export const metadata: Metadata = { title: "Businesses · Platform" };

/** Renders once the browser has a session (see RealtyShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <NoHotelSelected />;
}
