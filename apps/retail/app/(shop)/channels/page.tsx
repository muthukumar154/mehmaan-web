import type { Metadata } from "next";
import { ShopChannels } from "@retail/components/shop-channels";

export const metadata: Metadata = { title: "Channels" };

/** Renders once the browser has a session (see ShopShell), so it is never instant. */
export const instant = false;

export default function ChannelsPage() {
  return <ShopChannels />;
}
