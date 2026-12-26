import type { Metadata } from "next";
import { Suspense } from "react";
import { Posts } from "@/components/posts/posts";

export const metadata: Metadata = { title: "Posts" };

/** Renders once the browser has a session (see ShopShell), so it is never instant. */
export const instant = false;

export default function PostsPage() {
  return (
    // The tab comes from the URL (?tab=failed, as the failure email links).
    <Suspense>
      <Posts />
    </Suspense>
  );
}
