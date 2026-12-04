import type { Metadata } from "next";
import { Admin } from "@/components/admin/admin";

export const metadata: Metadata = { title: "Admin console" };

/** Renders once the browser has a session (see AppShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <Admin />;
}
