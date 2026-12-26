"use client";

import { BookOpen, Inbox, Megaphone, Plug, Ruler, Settings, Shield, Shirt, ShoppingBag, Store } from "lucide-react";
import { usePathname } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { Frame, FrameSkeleton, Sidebar, type NavGroup } from "@/components/shell/frame";
import { HotelContext } from "@/components/shell/hotel-context";
import { canManage, EmptyState } from "@/components/shell/page";
import { useStoredHotel } from "@/lib/hotel-store";
import { meFor } from "@/lib/industry";
import { useOrders } from "@/lib/orders";
import { usePosts } from "@/lib/posts";
import { useMe } from "@/lib/queries";
import { useHotelEvents } from "@/lib/realtime";
import type { Me } from "@/lib/types";
import { useOverview } from "@/lib/workspace";
import { BRAND } from "@retail/brand";
import { BrandIcon, BrandMark } from "./brand-mark";

/**
 * The frame around every signed-in page. Shared screens read the business from
 * HotelContext, so a shop is provided under the same name.
 */
export function ShopShell({ children }: { children: ReactNode }) {
  const { data, isPending, error } = useMe();
  const me = useMemo(() => (data ? meFor("retail", data) : undefined), [data]);
  const [picked, pickShop] = useStoredHotel();
  const pathname = usePathname();
  const shop = me?.hotels.find((candidate) => candidate.slug === picked) ?? me?.hotels[0];
  const { connected } = useHotelEvents(shop?.slug ?? null);

  if (isPending && !me) return <FrameSkeleton />;
  if (!me) {
    return <p className="p-6 text-sm text-destructive">{error?.message ?? "Couldn't load your account."}</p>;
  }

  // The platform area draws its own frame (ShopAdmin).
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return <div className="h-full">{children}</div>;
  }

  return (
    <Frame
      logo={<BrandMark />}
      sidebar={(close) => <ShopSidebar me={me} shop={shop} onPick={pickShop} close={close} />}
    >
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
    </Frame>
  );
}

function ShopSidebar({
  me,
  shop,
  onPick,
  close,
}: {
  me: Me;
  shop: Me["hotels"][number] | undefined;
  onPick: (slug: string) => void;
  close: () => void;
}) {
  const overview = useOverview(shop?.slug ?? "");
  const waiting = overview.data?.conversations.waitingHuman ?? 0;
  const orders = useOrders(shop?.slug ?? "", "requested", Boolean(shop));
  const ordersWaiting = orders.data?.counts.requested ?? 0;
  // Only owners post; staff get no Posts item and no request for it.
  const owner = canManage(shop?.role);
  const posts = usePosts(shop?.slug ?? "", "scheduled", Boolean(shop) && owner);
  const failedPosts = posts.data?.counts.failedUnseen ?? 0;
  const groups: NavGroup[] = shop
    ? [
        {
          label: "Workspace",
          items: [
            { href: "/inbox", label: "Inbox", icon: Inbox, badge: { count: waiting, urgent: true } },
            { href: "/orders", label: "Orders", icon: ShoppingBag, badge: { count: ordersWaiting, urgent: true } },
            { href: "/products", label: "Products", icon: Shirt },
            { href: "/size-charts", label: "Size charts", icon: Ruler },
            ...(owner
              ? [{ href: "/posts", label: "Posts", icon: Megaphone, badge: { count: failedPosts, urgent: true } }]
              : []),
          ],
        },
        {
          label: "Assistant",
          items: [
            { href: "/shop-info", label: "Shop info", icon: BookOpen },
            { href: "/channels", label: "Channels", icon: Plug },
            { href: "/settings", label: "Settings", icon: Settings },
          ],
        },
      ]
    : [];
  if (me.platformAdmin) {
    groups.push({ label: "Platform", items: [{ href: "/admin", label: "Admin console", icon: Shield }] });
  }

  return (
    <Sidebar
      brand={{ icon: <BrandIcon />, name: BRAND.name, tagline: "Customer assistant" }}
      me={me}
      business={shop}
      switchLabel="Switch shop"
      onPick={(slug) => {
        onPick(slug);
        close();
      }}
      onNavigate={close}
      groups={groups}
    />
  );
}
