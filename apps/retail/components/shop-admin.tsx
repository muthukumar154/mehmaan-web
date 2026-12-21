"use client";

import { Activity, Server, Store } from "lucide-react";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { BRAND } from "@retail/brand";
import { BrandIcon } from "./brand-mark";

/** The shop app's platform area: the same console, for shops only. */
export function ShopAdmin({ children }: { children: ReactNode }) {
  return (
    <AdminShell
      scope={{ industry: "retail", base: "/admin/shops" }}
      brand={{ icon: <BrandIcon />, name: BRAND.name }}
      home="/inbox"
      items={[
        { href: "/admin/shops", label: "Shops", icon: Store },
        { href: "/admin/jobs", label: "Jobs", icon: Activity },
        { href: "/admin/health", label: "Health", icon: Server },
      ]}
    >
      {children}
    </AdminShell>
  );
}
