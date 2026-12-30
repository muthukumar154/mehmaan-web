import type { Metadata } from "next";
import { RealtySettings } from "@realty/components/realty-settings";

export const metadata: Metadata = { title: "Settings" };

/** Renders once the browser has a session (see RealtyShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <RealtySettings />;
}
