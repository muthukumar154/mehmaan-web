import type { Metadata } from "next";
import { Inquiries } from "@/components/inquiries/inquiries";

export const metadata: Metadata = { title: "Enquiries" };

/** Renders once the browser has a session (see AppShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <Inquiries />;
}
