import type { Metadata } from "next";
import { Settings } from "@/components/settings/settings";

export const metadata: Metadata = { title: "Settings" };

/** Renders once the browser has a session (see AppShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <Settings />;
}
