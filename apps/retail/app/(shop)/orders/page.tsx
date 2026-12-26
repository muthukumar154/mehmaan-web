import type { Metadata } from "next";
import { Orders } from "@/components/orders/orders";

export const metadata: Metadata = { title: "Orders" };

/** Renders once the browser has a session (see ShopShell), so it is never instant. */
export const instant = false;

export default function OrdersPage() {
  return <Orders />;
}
