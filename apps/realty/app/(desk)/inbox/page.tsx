import type { Metadata } from "next";
import { Inbox } from "@/components/inbox/inbox";

export const metadata: Metadata = { title: "Inbox" };

/** Renders once the browser has a session (see RealtyShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <Inbox />;
}
