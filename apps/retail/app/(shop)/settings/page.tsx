import type { Metadata } from "next";
import { ShopSettings } from "@retail/components/shop-settings";

export const metadata: Metadata = { title: "Settings" };

/** Renders once the browser has a session (see ShopShell), so it is never instant. */
export const instant = false;

export default function SettingsPage() {
  return <ShopSettings />;
}
