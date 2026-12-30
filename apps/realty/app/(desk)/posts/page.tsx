import type { Metadata } from "next";
import { Suspense } from "react";
import { RealtyPosts } from "@realty/components/realty-posts";

export const metadata: Metadata = { title: "Posts" };

/** Renders once the browser has a session (see RealtyShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return (
    // The tab and a listing to post come from the URL (?tab=failed, ?listing=…).
    <Suspense>
      <RealtyPosts />
    </Suspense>
  );
}
