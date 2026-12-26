"use client";

import { ShieldAlert, Store, Users, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { ProfileForm, Team } from "@/components/settings/settings";
import { useHotel } from "@/components/shell/hotel-context";
import { canManage, PageBody, PageHeader } from "@/components/shell/page";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useHotelSettings } from "@/lib/workspace";

type Tab = "profile" | "team";
const TABS: Array<{ key: Tab; label: string; icon: LucideIcon }> = [
  { key: "profile", label: "Shop profile", icon: Store },
  { key: "team", label: "Team", icon: Users },
];

/** The shop's details, contact (where order and call alerts go) and team. */
export function ShopSettings() {
  const { hotel: shop } = useHotel();
  const [tab, setTab] = useState<Tab>("profile");
  const { data: settings, isPending } = useHotelSettings(shop.slug);
  const editable = canManage(shop.role);

  return (
    <PageBody>
      <PageHeader title="Settings" description={`Manage ${shop.name}'s details, contact and team.`} />

      {!editable ? (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <ShieldAlert className="size-4 shrink-0" />
          Only shop owners can change settings. You can view them.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {TABS.map((option) => {
            const Icon = option.icon;
            return (
              <button
                key={option.key}
                onClick={() => setTab(option.key)}
                className={cn(
                  "flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition",
                  tab === option.key
                    ? "bg-white text-indigo-700 shadow-soft ring-1 ring-slate-200/70"
                    : "text-slate-600 hover:bg-white/60 hover:text-slate-900",
                )}
              >
                <Icon className="size-4" />
                {option.label}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0">
          {tab === "team" ? (
            <Team slug={shop.slug} editable={editable} noun="Shop" />
          ) : isPending || !settings ? (
            <Skeleton className="h-96 rounded-2xl" />
          ) : (
            <ProfileForm key={settings.id} settings={settings} editable={editable} noun="Shop" />
          )}
        </div>
      </div>
    </PageBody>
  );
}
