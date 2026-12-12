"use client";

import {
  Activity,
  ArrowLeft,
  Building2,
  Inbox,
  Server,
  ShieldAlert,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { EmptyState, Panel } from "@/components/shell/page";
import { useMe } from "@/lib/queries";
import { useAdminOverview } from "@/lib/workspace";
import { cn } from "@/lib/utils";

/**
 * The platform area's own frame: a slim rail on the left, the section on the
 * right. It replaces the hotel workspace sidebar while under /admin, so a
 * platform admin is never confused about which hotel a setting applies to.
 */

interface RailItem {
  href: string;
  label: string;
  icon: LucideIcon;
  soon?: boolean;
  badge?: number;
}

export function AdminShell({ children }: { children: ReactNode }) {
  const { data: me } = useMe();
  const pathname = usePathname();
  const overview = useAdminOverview();

  if (me && !me.platformAdmin) {
    return (
      <div className="grid h-full place-items-center bg-canvas p-6">
        <Panel className="max-w-md">
          <EmptyState
            icon={ShieldAlert}
            title="Platform admins only"
            description="This area is for the Mehmaan team."
            action={
              <Link href="/overview" className="text-sm font-medium text-indigo-600 hover:underline">
                Back to your workspace
              </Link>
            }
          />
        </Panel>
      </div>
    );
  }

  const items: RailItem[] = [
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
  ];

  return (
    <div className="flex h-full flex-col bg-canvas lg:flex-row">
      <aside className="relative flex shrink-0 flex-col overflow-hidden bg-[#0f0d2e] text-white lg:w-64">
        <div className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-24 size-72 rounded-full bg-teal-500/15 blur-3xl" />

        <div className="relative hidden items-center gap-2.5 px-5 pb-4 pt-5 lg:flex">
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG */}
          <img src="/brand/icon.svg" alt="" className="size-8 rounded-lg" />
          <div>
            <p className="text-[15px] font-semibold leading-none tracking-tight">Mehmaan AI</p>
            <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.14em] text-teal-300">Platform</p>
          </div>
        </div>

        <nav className="relative flex gap-1 overflow-x-auto px-3 py-2 lg:mt-3 lg:flex-1 lg:flex-col lg:gap-0.5 lg:py-0">
          <p className="hidden px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-200/40 lg:block">
            Platform
          </p>
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group relative flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition",
                  active ? "bg-white/10 text-white" : "text-indigo-100/70 hover:bg-white/5 hover:text-white",
                )}
              >
                {active ? (
                  <span className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-gradient-to-b from-indigo-300 to-teal-300" />
                ) : null}
                <Icon
                  className={cn(
                    "size-[18px]",
                    active ? "text-teal-300" : "text-indigo-200/60 group-hover:text-indigo-100",
                  )}
                />
                {item.label}
                {item.soon ? (
                  <span className="ml-auto rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-100/70">
                    Soon
                  </span>
                ) : item.badge ? (
                  <span className="ml-auto min-w-5 rounded-full bg-amber-400 px-1.5 py-0.5 text-center text-[10px] font-semibold text-amber-950">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="relative hidden border-t border-white/10 p-3 lg:block">
          <Link
            href="/overview"
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-indigo-100/70 transition hover:bg-white/5 hover:text-white"
          >
            <ArrowLeft className="size-4 text-indigo-200/60" />
            Back to workspace
          </Link>
          {me ? (
            <p className="truncate px-3 pt-2 text-[11px] text-indigo-200/60" title={me.user.email}>
              {me.user.email}
            </p>
          ) : null}
        </div>
      </aside>

      <div className="min-h-0 min-w-0 flex-1">{children}</div>
    </div>
  );
}
