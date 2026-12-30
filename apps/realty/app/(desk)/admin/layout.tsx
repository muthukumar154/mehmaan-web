import type { ReactNode } from "react";
import { RealtyAdmin } from "@realty/components/realty-admin";

/** The platform area: platform admins only (the API enforces it too). */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <RealtyAdmin>{children}</RealtyAdmin>;
}
