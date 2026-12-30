"use client";

import { BookOpen, Building, Inbox, Megaphone, Plug, Settings, Shield, UserPlus } from "lucide-react";
import { usePathname } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { Frame, FrameSkeleton, Sidebar, type NavGroup } from "@/components/shell/frame";
import { HotelContext } from "@/components/shell/hotel-context";
import { EmptyState } from "@/components/shell/page";
import { useStoredHotel } from "@/lib/hotel-store";
import { meFor } from "@/lib/industry";
import { useMe } from "@/lib/queries";
import { useHotelEvents } from "@/lib/realtime";
import type { Me } from "@/lib/types";
import { useOverview } from "@/lib/workspace";
import { BRAND } from "@realty/brand";
import { BrandIcon, BrandMark } from "./brand-mark";

/**
 * The frame around every signed-in page. Shared screens read the business from
 * HotelContext, so a real-estate business is provided under the same name.
 */
export function RealtyShell({ children }: { children: ReactNode }) {
  const { data, isPending, error } = useMe();
  const me = useMemo(() => (data ? meFor("realty", data) : undefined), [data]);
  const [picked, pick] = useStoredHotel();
  const pathname = usePathname();
  const business = me?.hotels.find((candidate) => candidate.slug === picked) ?? me?.hotels[0];
  const { connected } = useHotelEvents(business?.slug ?? null);

  if (isPending && !me) return <FrameSkeleton />;
  if (!me) {
    return <p className="p-6 text-sm text-destructive">{error?.message ?? "Couldn't load your account."}</p>;
  }

  // The platform area draws its own frame (RealtyAdmin).
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return <div className="h-full">{children}</div>;
  }

  return (
    <Frame
      logo={<BrandMark />}
      sidebar={(close) => <RealtySidebar me={me} business={business} onPick={pick} close={close} />}
    >
      {business ? (
        <HotelContext.Provider value={{ me, hotel: business, live: connected }}>{children}</HotelContext.Provider>
      ) : (
        <div className="grid h-full place-items-center p-6">
          <EmptyState
            icon={Building}
            title="No business yet"
            description="Your account isn't linked to a real-estate business yet. Ask the owner to invite you."
          />
        </div>
      )}
    </Frame>
  );
}

function RealtySidebar({
  me,
  business,
  onPick,
  close,
}: {
  me: Me;
  business: Me["hotels"][number] | undefined;
  onPick: (slug: string) => void;
  close: () => void;
}) {
  const overview = useOverview(business?.slug ?? "");
  const waiting = overview.data?.conversations.waitingHuman ?? 0;
  const groups: NavGroup[] = business
    ? [
        {
          label: "Workspace",
          items: [
            { href: "/inbox", label: "Inbox", icon: Inbox, badge: { count: waiting, urgent: true } },
            { href: "/listings", label: "Listings", icon: Building },
            { href: "/leads", label: "Leads", icon: UserPlus },
            { href: "/posts", label: "Posts", icon: Megaphone },
          ],
        },
        {
          label: "Assistant",
          items: [
            { href: "/business-info", label: "Business info", icon: BookOpen },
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
      brand={{ icon: <BrandIcon />, name: BRAND.name, tagline: "Property assistant" }}
      me={me}
      business={business}
      switchLabel="Switch business"
      onPick={(slug) => {
        onPick(slug);
        close();
      }}
      onNavigate={close}
      groups={groups}
    />
  );
}
