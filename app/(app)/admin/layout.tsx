import { AdminShell } from "@/components/admin/admin-shell";

/** The platform area: platform admins only (the API enforces it too). */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
