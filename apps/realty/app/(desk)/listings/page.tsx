import type { Metadata } from "next";
import { ListingsScreen } from "@realty/components/listings-screen";

export const metadata: Metadata = { title: "Listings" };

/** Renders once the browser has a session (see RealtyShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <ListingsScreen />;
}
