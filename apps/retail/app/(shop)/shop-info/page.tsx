import type { Metadata } from "next";
import { Knowledge } from "@/components/knowledge/knowledge";

export const metadata: Metadata = { title: "Shop info" };

/** Renders once the browser has a session (see ShopShell), so it is never instant. */
export const instant = false;

export default function ShopInfoPage() {
  return <Knowledge />;
}
