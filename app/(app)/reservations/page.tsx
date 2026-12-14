import type { Metadata } from "next";
import { Reservations } from "@/components/reservations/reservations";

export const metadata: Metadata = { title: "Bookings" };

/** Renders once the browser has a session (see AppShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <Reservations />;
}
