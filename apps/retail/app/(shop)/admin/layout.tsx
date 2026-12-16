import type { ReactNode } from "react";
import { ShopAdmin } from "@retail/components/shop-admin";

/** The platform area: platform admins only (the API enforces it too). */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <ShopAdmin>{children}</ShopAdmin>;
}
