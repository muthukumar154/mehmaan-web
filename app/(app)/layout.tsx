import { Suspense } from "react";
import { AppShell } from "@/components/shell/app-shell";

/**
 * Everything behind sign-in. The shell shows its own skeleton until /api/me answers.
 * The shell reads the pathname, which suspends during prerendering on routes with an
 * unknown dynamic param (e.g. /admin/hotels/[slug]); static routes are unaffected.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<div className="h-full bg-canvas" />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
