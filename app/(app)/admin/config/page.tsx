import type { Metadata } from "next";
import { GlobalConfigPage } from "@/components/admin/platform-pages";

export const metadata: Metadata = { title: "Global config · Platform" };

/** Renders once the browser has a session (see AppShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <GlobalConfigPage />;
}
