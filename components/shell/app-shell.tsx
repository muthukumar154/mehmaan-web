"use client";

import {
  BedDouble,
  BookCheck,
  BookOpen,
  Building2,
  CalendarCheck,
  CircleHelp,
  Inbox,
  LayoutDashboard,
  Settings,
  Shield,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { copy } from "@/lib/copy";
import { useStoredHotel } from "@/lib/hotel-store";
import { meFor } from "@/lib/industry";
import { useMe } from "@/lib/queries";
import { useHotelEvents } from "@/lib/realtime";
import type { Me } from "@/lib/types";
import { useOverview } from "@/lib/workspace";
import { Frame, FrameSkeleton, Sidebar, type NavGroup } from "./frame";
import { HotelContext } from "./hotel-context";
import { canManage } from "./page";

export function AppShell({ children }: { children: ReactNode }) {
  const { data, isPending, error } = useMe();
  // Shops have their own app; this one only lists hotels.
  const me = useMemo(() => (data ? meFor("hotel", data) : undefined), [data]);
  const [picked, pickHotel] = useStoredHotel();
  const pathname = usePathname();
  const hotelForEvents = me?.hotels.find((candidate) => candidate.slug === picked) ?? me?.hotels[0];
  const { connected } = useHotelEvents(hotelForEvents?.slug ?? null);

  if (isPending && !me) return <FrameSkeleton />;
  if (!me) {
    // api() already redirects on 401. A failed background refetch keeps the
    // last good data on screen, so this only shows before the first load.
    return <p className="p-6 text-sm text-destructive">{error?.message ?? "Couldn't load your account."}</p>;
  }

  // The platform area draws its own frame (AdminShell), not the hotel sidebar.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return <div className="h-full">{children}</div>;
  }

  const hotel = me.hotels.find((candidate) => candidate.slug === picked) ?? me.hotels[0];

  return (
    <Frame
      // eslint-disable-next-line @next/next/no-img-element -- static SVG
      logo={<img src="/brand/logo.svg" alt="Mehmaan AI" className="h-6" />}
      sidebar={(close) => <HotelSidebar me={me} hotel={hotel} onPick={pickHotel} close={close} />}
    >
      {hotel ? (
        <HotelContext.Provider value={{ me, hotel, live: connected }}>{children}</HotelContext.Provider>
      ) : (
        <NoHotel platformAdmin={me.platformAdmin}>{children}</NoHotel>
      )}
    </Frame>
  );
}

/** Platform admins with no hotel yet can still reach the admin console. */
function NoHotel({ platformAdmin, children }: { platformAdmin: boolean; children: ReactNode }) {
  const pathname = usePathname();
  if (platformAdmin && pathname.startsWith("/admin")) return <>{children}</>;
  return (
    <div className="grid h-full place-items-center p-6">
      <div className="max-w-md rounded-2xl border bg-white p-8 text-center shadow-soft">
        <Building2 className="mx-auto size-8 text-indigo-500" />
        <p className="mt-3 font-medium">{copy.shell.noHotelsTitle}</p>
        <p className="mt-1 text-sm text-slate-500">{copy.shell.noHotels}</p>
        {platformAdmin ? (
          <Link href="/admin" className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:underline">
            {copy.shell.openAdmin}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

function HotelSidebar({
  me,
  hotel,
  onPick,
  close,
}: {
  me: Me;
  hotel: Me["hotels"][number] | undefined;
  onPick: (slug: string) => void;
  close: () => void;
}) {
  const overview = useOverview(hotel?.slug ?? "");
  const waiting = overview.data?.conversations.waitingHuman ?? 0;
  const gaps = overview.data?.gaps.open ?? 0;

  const groups: NavGroup[] = [];
  if (hotel) {
    groups.push(
      {
        label: copy.shell.groupWorkspace,
        items: [
          { href: "/overview", label: copy.shell.overview, icon: LayoutDashboard },
          { href: "/inbox", label: copy.shell.inbox, icon: Inbox, badge: { count: waiting, urgent: true } },
          { href: "/inquiries", label: copy.shell.inquiries, icon: CalendarCheck },
          { href: "/leads", label: copy.shell.leads, icon: Users },
          ...(hotel.bookingEngine
            ? [{ href: "/reservations", label: copy.shell.reservations, icon: BookCheck }]
            : []),
          ...(hotel.bookingEngine && canManage(hotel.role)
            ? [{ href: "/rooms", label: copy.shell.rooms, icon: BedDouble }]
            : []),
        ],
      },
      {
        label: copy.shell.groupAssistant,
        items: [
          { href: "/knowledge", label: copy.shell.knowledge, icon: BookOpen },
          { href: "/questions", label: copy.shell.questions, icon: CircleHelp, badge: { count: gaps } },
          { href: "/settings", label: copy.shell.settings, icon: Settings },
        ],
      },
    );
  }
  if (me.platformAdmin) {
    groups.push({
      label: copy.shell.groupPlatform,
      items: [{ href: "/admin", label: copy.shell.admin, icon: Shield }],
    });
  }

  return (
    <Sidebar
      brand={{
        // eslint-disable-next-line @next/next/no-img-element -- static SVG
        icon: <img src="/brand/icon.svg" alt="" className="size-8 rounded-lg" />,
        name: "Mehmaan AI",
        tagline: copy.shell.tagline,
      }}
      me={me}
      business={hotel}
      switchLabel={copy.shell.switchHotel}
      onPick={(slug) => {
        onPick(slug);
        close();
      }}
      onNavigate={close}
      groups={groups}
      promo={hotel ? <WidgetPromo close={close} /> : null}
    />
  );
}

function WidgetPromo({ close }: { close: () => void }) {
  return (
    <div className="relative mx-3 mb-3 rounded-xl border border-white/10 bg-gradient-to-br from-indigo-500/20 to-teal-500/10 p-3 [@media(max-height:820px)]:hidden">
      <div className="flex items-center gap-2 text-xs font-medium">
        <Sparkles className="size-3.5 text-teal-300" />
        {copy.shell.widgetPromoTitle}
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-indigo-100/60">{copy.shell.widgetPromo}</p>
      <Link
        href="/settings?tab=widget"
        onClick={close}
        className="mt-2 inline-block text-[11px] font-semibold text-teal-300 hover:text-teal-200"
      >
        {copy.shell.widgetPromoCta} →
      </Link>
    </div>
  );
}
