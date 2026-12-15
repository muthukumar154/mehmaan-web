"use client";

import {
  BedDouble,
  BookOpen,
  BookCheck,
  Building2,
  CalendarCheck,
  ChevronsUpDown,
  CircleHelp,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  Sparkles,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { authClient } from "@/lib/auth-client";
import { copy } from "@/lib/copy";
import { initials } from "@/lib/format";
import { useStoredHotel } from "@/lib/hotel-store";
import { meFor } from "@/lib/industry";
import { useMe } from "@/lib/queries";
import { useHotelEvents } from "@/lib/realtime";
import { useOverview } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { HotelContext } from "./hotel-context";
import { canManage } from "./page";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: "waiting" | "gaps";
}

const WORKSPACE: NavItem[] = [
  { href: "/overview", label: copy.shell.overview, icon: LayoutDashboard },
  { href: "/inbox", label: copy.shell.inbox, icon: Inbox, badge: "waiting" },
  { href: "/inquiries", label: copy.shell.inquiries, icon: CalendarCheck },
  { href: "/leads", label: copy.shell.leads, icon: Users },
];
const ASSISTANT: NavItem[] = [
  { href: "/knowledge", label: copy.shell.knowledge, icon: BookOpen },
  { href: "/questions", label: copy.shell.questions, icon: CircleHelp, badge: "gaps" },
  { href: "/settings", label: copy.shell.settings, icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { data, isPending, error } = useMe();
  // Shops have their own app; this one only lists hotels.
  const me = useMemo(() => (data ? meFor("hotel", data) : undefined), [data]);
  const [picked, pickHotel] = useStoredHotel();
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const hotelForEvents = me?.hotels.find((candidate) => candidate.slug === picked) ?? me?.hotels[0];
  const { connected } = useHotelEvents(hotelForEvents?.slug ?? null);

  if (isPending && !me) {
    return (
      <div className="flex h-full">
        <Skeleton className="hidden h-full w-64 rounded-none bg-[#0f0d2e] lg:block" />
        <div className="flex-1 space-y-4 bg-canvas p-8">
          <Skeleton className="h-8 w-56" />
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-28 rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }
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

  const sidebar = (
    <Sidebar
      me={me}
      hotel={hotel}
      onPickHotel={(slug) => {
        pickHotel(slug);
        setMobileOpen(false);
      }}
      onNavigate={() => setMobileOpen(false)}
    />
  );

  return (
    <div className="flex h-full bg-canvas">
      <aside className="hidden w-64 shrink-0 lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Close menu"
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative h-full w-72 animate-rise">{sidebar}</div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-3 border-b bg-white/80 px-4 py-2.5 backdrop-blur lg:hidden">
          <button
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
            className="grid size-9 place-items-center rounded-lg hover:bg-slate-100"
          >
            <Menu className="size-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG */}
          <img src="/brand/logo.svg" alt="Mehmaan AI" className="h-6" />
        </div>
        <main className="min-h-0 flex-1">
          {hotel ? (
            <HotelContext.Provider value={{ me, hotel, live: connected }}>{children}</HotelContext.Provider>
          ) : (
            <NoHotel platformAdmin={me.platformAdmin}>{children}</NoHotel>
          )}
        </main>
      </div>

      {mobileOpen ? (
        <button
          aria-label="Close menu"
          onClick={() => setMobileOpen(false)}
          className="fixed right-4 top-3 z-[60] grid size-9 place-items-center rounded-full bg-white shadow lg:hidden"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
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

function Sidebar({
  me,
  hotel,
  onPickHotel,
  onNavigate,
}: {
  me: NonNullable<ReturnType<typeof useMe>["data"]>;
  hotel: NonNullable<ReturnType<typeof useMe>["data"]>["hotels"][number] | undefined;
  onPickHotel: (slug: string) => void;
  onNavigate: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const overview = useOverview(hotel?.slug ?? "");
  const counts = {
    waiting: hotel ? (overview.data?.conversations.waitingHuman ?? 0) : 0,
    gaps: hotel ? (overview.data?.gaps.open ?? 0) : 0,
  };

  async function signOut() {
    await authClient.signOut();
    router.replace("/login");
  }

  const renderItem = (item: NavItem) => {
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
    const Icon = item.icon;
    const badge = item.badge ? counts[item.badge] : 0;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        className={cn(
          "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition",
          active ? "bg-white/10 text-white" : "text-indigo-100/70 hover:bg-white/5 hover:text-white",
        )}
      >
        {active ? (
          <span className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-gradient-to-b from-indigo-300 to-teal-300" />
        ) : null}
        <Icon className={cn("size-[18px]", active ? "text-teal-300" : "text-indigo-200/60 group-hover:text-indigo-100")} />
        {item.label}
        {badge > 0 ? (
          <span
            className={cn(
              "ml-auto min-w-5 rounded-full px-1.5 py-0.5 text-center text-[10px] font-semibold",
              item.badge === "waiting" ? "bg-amber-400 text-amber-950" : "bg-indigo-400/30 text-indigo-100",
            )}
          >
            {badge > 99 ? "99+" : badge}
          </span>
        ) : null}
      </Link>
    );
  };

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#0f0d2e] text-white">
      <div className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-indigo-600/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-24 size-72 rounded-full bg-teal-500/15 blur-3xl" />

      <div className="relative flex items-center gap-2.5 px-5 pb-4 pt-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- static SVG */}
        <img src="/brand/icon.svg" alt="" className="size-8 rounded-lg" />
        <div>
          <p className="text-[15px] font-semibold leading-none tracking-tight">Mehmaan AI</p>
          <p className="mt-1 text-[11px] text-indigo-200/60">{copy.shell.tagline}</p>
        </div>
      </div>

      {hotel ? (
        <div className="relative px-3">
          <DropdownMenu>
            <DropdownMenuTrigger
              className="flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-left text-sm transition hover:bg-white/10 disabled:cursor-default disabled:hover:bg-white/5"
              disabled={me.hotels.length < 2}
            >
              <span className="grid size-7 place-items-center rounded-lg bg-brand text-[11px] font-bold">
                {initials(hotel.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{hotel.name}</span>
                <span className="block text-[11px] capitalize text-indigo-200/60">
                  {hotel.role?.replace("_", " ")}
                </span>
              </span>
              {me.hotels.length > 1 ? <ChevronsUpDown className="size-4 text-indigo-200/60" /> : null}
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-60">
              <DropdownMenuGroup>
                <DropdownMenuLabel>{copy.shell.switchHotel}</DropdownMenuLabel>
                {me.hotels.map((option) => (
                  <DropdownMenuItem key={option.slug} onClick={() => onPickHotel(option.slug)}>
                    {option.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null}

      <nav className="relative mt-5 flex-1 space-y-6 overflow-y-auto px-3">
        {hotel ? (
          <>
            <div className="space-y-0.5">
              <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-200/40">
                {copy.shell.groupWorkspace}
              </p>
              {WORKSPACE.map(renderItem)}
              {hotel.bookingEngine
                ? renderItem({ href: "/reservations", label: copy.shell.reservations, icon: BookCheck })
                : null}
              {hotel.bookingEngine && canManage(hotel.role)
                ? renderItem({ href: "/rooms", label: copy.shell.rooms, icon: BedDouble })
                : null}
            </div>
            <div className="space-y-0.5">
              <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-200/40">
                {copy.shell.groupAssistant}
              </p>
              {ASSISTANT.map(renderItem)}
            </div>
          </>
        ) : null}
        {me.platformAdmin ? (
          <div className="space-y-0.5">
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-200/40">
              {copy.shell.groupPlatform}
            </p>
            {renderItem({ href: "/admin", label: copy.shell.admin, icon: Shield })}
          </div>
        ) : null}
      </nav>

      {hotel ? (
        <div className="relative mx-3 mb-3 rounded-xl border border-white/10 bg-gradient-to-br from-indigo-500/20 to-teal-500/10 p-3 [@media(max-height:820px)]:hidden">
          <div className="flex items-center gap-2 text-xs font-medium">
            <Sparkles className="size-3.5 text-teal-300" />
            {copy.shell.widgetPromoTitle}
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-indigo-100/60">{copy.shell.widgetPromo}</p>
          <Link
            href="/settings?tab=widget"
            onClick={onNavigate}
            className="mt-2 inline-block text-[11px] font-semibold text-teal-300 hover:text-teal-200"
          >
            {copy.shell.widgetPromoCta} →
          </Link>
        </div>
      ) : null}

      <div className="relative border-t border-white/10 p-3">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left transition hover:bg-white/5">
            <Avatar className="size-8 ring-2 ring-white/10">
              <AvatarFallback className="bg-brand text-xs font-semibold text-white">
                {initials(me.user.name || me.user.email)}
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{me.user.name}</span>
              <span className="block truncate text-[11px] text-indigo-200/60">{me.user.email}</span>
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{me.user.email}</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void signOut()}>
              <LogOut className="size-4" />
              {copy.shell.signOut}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
