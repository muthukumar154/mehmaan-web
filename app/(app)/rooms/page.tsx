import type { Metadata } from "next";
import { RoomsPage } from "@/components/booking-engine/rooms-page";

export const metadata: Metadata = { title: "Rooms & rates" };

/** Renders once the browser has a session (see AppShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <RoomsPage />;
}
