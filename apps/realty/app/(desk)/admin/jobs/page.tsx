import type { Metadata } from "next";
import { JobsPage } from "@/components/admin/platform-pages";

export const metadata: Metadata = { title: "Job queue · Platform" };

/** Renders once the browser has a session (see RealtyShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <JobsPage />;
}
