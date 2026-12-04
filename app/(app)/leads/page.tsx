import type { Metadata } from "next";
import { Leads } from "@/components/leads/leads";

export const metadata: Metadata = { title: "Leads" };

/** Renders once the browser has a session (see AppShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <Leads />;
}
