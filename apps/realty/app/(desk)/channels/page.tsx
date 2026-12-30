import type { Metadata } from "next";
import { RealtyChannels } from "@realty/components/realty-channels";

export const metadata: Metadata = { title: "Channels" };

/** Renders once the browser has a session (see RealtyShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <RealtyChannels />;
}
