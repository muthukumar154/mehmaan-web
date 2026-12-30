import type { Metadata } from "next";
import { LeadsScreen } from "@realty/components/leads-screen";

export const metadata: Metadata = { title: "Leads" };

/** Renders once the browser has a session (see RealtyShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <LeadsScreen />;
}
