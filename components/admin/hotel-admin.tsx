"use client";

import { Activity, Building2, Inbox, Server, SlidersHorizontal } from "lucide-react";
import type { ReactNode } from "react";
import { useAdminOverview } from "@/lib/workspace";
import { AdminShell } from "./admin-shell";

/** The hotel app's platform area. It lists shops too, so nothing is out of reach. */
export function HotelAdmin({ children }: { children: ReactNode }) {
  const overview = useAdminOverview();
  return (
    <AdminShell
      scope={{ industry: null, base: "/admin/hotels" }}
      brand={{
        // eslint-disable-next-line @next/next/no-img-element -- static SVG
        icon: <img src="/brand/icon.svg" alt="" className="size-8 rounded-lg" />,
        name: "Mehmaan AI",
      }}
      home="/overview"
      items={[
        { href: "/admin/hotels", label: "Hotels", icon: Building2 },
        {
          href: "/admin/demos",
          label: "Demo requests",
          icon: Inbox,
          badge: overview.data?.totals.newDemoRequests,
        },
        { href: "/admin/jobs", label: "Jobs", icon: Activity },
        { href: "/admin/health", label: "Health", icon: Server },
        { href: "/admin/config", label: "Global config", icon: SlidersHorizontal, soon: true },
      ]}
    >
      {children}
    </AdminShell>
  );
}
