"use client";

import { ChevronsUpDown, LogOut, Menu, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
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
import type { Me } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The frame around every signed-in page: a sidebar that becomes a drawer on
 * phones. The hotel and shop apps both use it, so they keep the same layout.
 */

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Hidden at 0. `urgent` is for people waiting on a reply. */
  badge?: { count: number; urgent?: boolean };
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export function FrameSkeleton() {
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

interface FrameProps {
  /** Shown in the top bar on phones. */
  logo: ReactNode;
  /** `close` shuts the phone drawer. */
  sidebar: (close: () => void) => ReactNode;
  children: ReactNode;
}

export function Frame({ logo, sidebar, children }: FrameProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const content = sidebar(() => setMobileOpen(false));

  return (
    <div className="flex h-full bg-canvas">
      <aside className="hidden w-64 shrink-0 lg:block">{content}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Close menu"
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative h-full w-72 animate-rise">{content}</div>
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
          {logo}
        </div>
        <main className="min-h-0 flex-1">{children}</main>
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

interface SidebarProps {
  brand: { icon: ReactNode; name: string; tagline: string };
  me: Me;
  business: Me["hotels"][number] | undefined;
  switchLabel: string;
  onPick: (slug: string) => void;
  onNavigate: () => void;
  groups: NavGroup[];
  promo?: ReactNode;
}

export function Sidebar({
  brand,
  me,
  business,
  switchLabel,
  onPick,
  onNavigate,
  groups,
  promo,
}: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();

  async function signOut() {
    await authClient.signOut();
    router.replace("/login");
  }

  const renderItem = (item: NavItem) => {
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
    const Icon = item.icon;
    const badge = item.badge?.count ?? 0;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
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
              item.badge?.urgent ? "bg-amber-400 text-amber-950" : "bg-indigo-400/30 text-indigo-100",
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
        {brand.icon}
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold leading-none tracking-tight">{brand.name}</p>
          <p className="mt-1 truncate text-[11px] text-indigo-200/60">{brand.tagline}</p>
        </div>
      </div>

      {business ? (
        <div className="relative px-3">
          <DropdownMenu>
            <DropdownMenuTrigger
              className="flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-left text-sm transition hover:bg-white/10 disabled:cursor-default disabled:hover:bg-white/5"
              disabled={me.hotels.length < 2}
            >
              <span className="grid size-7 place-items-center rounded-lg bg-brand text-[11px] font-bold">
                {initials(business.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{business.name}</span>
                <span className="block text-[11px] capitalize text-indigo-200/60">
                  {business.role?.replace("_", " ")}
                </span>
              </span>
              {me.hotels.length > 1 ? <ChevronsUpDown className="size-4 text-indigo-200/60" /> : null}
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-60">
              <DropdownMenuGroup>
                <DropdownMenuLabel>{switchLabel}</DropdownMenuLabel>
                {me.hotels.map((option) => (
                  <DropdownMenuItem key={option.slug} onClick={() => onPick(option.slug)}>
                    {option.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null}

      <nav aria-label="Main" className="relative mt-5 flex-1 space-y-6 overflow-y-auto px-3">
        {groups.map((group) => (
          <div key={group.label} className="space-y-0.5">
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-200/40">
              {group.label}
            </p>
            {group.items.map(renderItem)}
          </div>
        ))}
      </nav>

      {promo}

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
