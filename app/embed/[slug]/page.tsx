import type { Metadata } from "next";
import { Suspense } from "react";
import { EmbedChat } from "@/components/embed/embed-chat";

export const metadata: Metadata = { title: "Chat", robots: { index: false } };

/** The guest chat reads its hotel from the URL in the browser, so it is never instant. */
export const instant = false;

export default function EmbedPage() {
  return (
    <div className="h-dvh">
      <Suspense fallback={<div className="h-full bg-white" />}>
        <EmbedChat />
      </Suspense>
    </div>
  );
}
