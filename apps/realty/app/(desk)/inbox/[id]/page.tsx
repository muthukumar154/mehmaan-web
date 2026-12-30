import type { Metadata } from "next";
import { Inbox } from "@/components/inbox/inbox";

export const metadata: Metadata = { title: "Inbox" };

/** Renders once the browser has a session (see RealtyShell), so it is never instant. */
export const instant = false;

/** One conversation's own address: /inbox/<conversation id>. */
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Inbox initialId={decodeURIComponent(id)} />;
}
