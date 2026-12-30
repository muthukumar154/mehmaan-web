"use client";

import { Activity, Building, Server } from "lucide-react";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { BRAND } from "@realty/brand";
import { BrandIcon } from "./brand-mark";

/** The real-estate app's platform area: the same console, for real-estate businesses only. */
export function RealtyAdmin({ children }: { children: ReactNode }) {
  return (
    <AdminShell
      scope={{ industry: "realty", base: "/admin/businesses" }}
      brand={{ icon: <BrandIcon />, name: BRAND.name }}
      home="/listings"
      items={[
        { href: "/admin/businesses", label: "Businesses", icon: Building },
        { href: "/admin/jobs", label: "Jobs", icon: Activity },
        { href: "/admin/health", label: "Health", icon: Server },
      ]}
    >
      {children}
    </AdminShell>
  );
}
