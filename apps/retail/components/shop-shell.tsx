"use client";

import { Inbox, LogOut, Plug, Store, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { HotelContext } from "@/components/shell/hotel-context";
import { EmptyState } from "@/components/shell/page";
import { Skeleton } from "@/components/ui/skeleton";
import { authClient } from "@/lib/auth-client";
import { useStoredHotel } from "@/lib/hotel-store";
import { meFor } from "@/lib/industry";
import { useMe } from "@/lib/queries";
import { useHotelEvents } from "@/lib/realtime";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-mark";

/** Products and orders join this list when their screens exist. */
const NAV: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/channels", label: "Channels", icon: Plug },
];

/**
 * The frame around every signed-in page. Shared screens read the business from
 * HotelContext, so a shop is provided under the same name.
 */
export function ShopShell({ children }: { children: ReactNode }) {
  const { data, isPending, error } = useMe();
  const me = useMemo(() => (data ? meFor("retail", data) : undefined), [data]);
  const [picked, pickShop] = useStoredHotel();
  const pathname = usePathname();
  const router = useRouter();
  const shop = me?.hotels.find((candidate) => candidate.slug === picked) ?? me?.hotels[0];
  const { connected } = useHotelEvents(shop?.slug ?? null);

  async function signOut() {
    await authClient.signOut();
    router.replace("/login");
  }

  if (isPending && !me) return <Skeleton className="h-full rounded-none" />;
  if (!me) {
    return <p className="p-6 text-sm text-destructive">{error?.message ?? "Couldn't load your account."}</p>;
  }

  return (
    <div className="flex h-full flex-col bg-canvas">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b bg-white px-4 py-2.5">
        <BrandMark />
        <nav className="flex gap-1" aria-label="Main">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium",
                  active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100",
                )}
              >
                <Icon className="size-4" />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          {me.hotels.length > 1 ? (
            <select
              className="field w-auto!"
              aria-label="Switch shop"
              value={shop?.slug}
              onChange={(event) => pickShop(event.target.value)}
            >
              {me.hotels.map((option) => (
                <option key={option.slug} value={option.slug}>
                  {option.name}
                </option>
              ))}
            </select>
          ) : shop ? (
            <span className="text-sm font-medium text-slate-700">{shop.name}</span>
          ) : null}
          <button
            onClick={() => void signOut()}
            aria-label="Sign out"
            className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </header>
      <main className="min-h-0 flex-1">
        {shop ? (
          <HotelContext.Provider value={{ me, hotel: shop, live: connected }}>{children}</HotelContext.Provider>
        ) : (
          <div className="grid h-full place-items-center p-6">
            <EmptyState
              icon={Store}
              title="No shop yet"
              description="Your account isn't linked to a shop yet. Ask the shop owner to invite you."
            />
          </div>
        )}
      </main>
    </div>
  );
}
