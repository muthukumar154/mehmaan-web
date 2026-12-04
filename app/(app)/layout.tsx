import { AppShell } from "@/components/shell/app-shell";

/** Everything behind sign-in. The shell shows its own skeleton until /api/me answers. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
