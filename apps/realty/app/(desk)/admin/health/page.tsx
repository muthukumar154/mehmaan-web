import type { Metadata } from "next";
import { HealthPage } from "@/components/admin/platform-pages";

export const metadata: Metadata = { title: "System health · Platform" };

/** Renders once the browser has a session (see RealtyShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <HealthPage />;
}
