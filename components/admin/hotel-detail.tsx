"use client";

import {
  ArrowLeft,
  BookOpen,
  Bot,
  Building2,
  CalendarCheck,
  Clock,
  Globe,
  History,
  LayoutGrid,
  LayoutDashboard,
  Mail,
  MapPin,
  Phone,
  Plug,
  Ruler,
  Shirt,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Knowledge } from "@/components/knowledge/knowledge";
import { ProductsScreen } from "@/components/products/products-screen";
import { SizeCharts } from "@/components/products/size-charts";
import { HotelContext } from "@/components/shell/hotel-context";
import { EmptyState, Pill } from "@/components/shell/page";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { useHotelConfig, type HotelConfig } from "@/lib/admin";
import { initials } from "@/lib/format";
import { industryOf, type Industry } from "@/lib/industry";
import { useMe } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { ChangeSlug } from "./change-slug";
import { useAdminScope, useScopeWords } from "./scope";
import { ActivityTab } from "./tabs/activity";
import { AgentTab } from "./tabs/agent";
import { BookingTab } from "./tabs/booking";
import { ChannelsTab } from "./tabs/channels";
import { ContentTab } from "./tabs/content";
import { MembersTab } from "./tabs/members";
import { OverviewTab } from "./tabs/overview";

type Tab =
  | "overview"
  | "agent"
  | "content"
  | "booking"
  | "products"
  | "size-charts"
  | "shop-info"
  | "channels"
  | "members"
  | "activity";

/** `only` marks what one kind of business has and the other does not. */
const TABS: Array<{ key: Tab; label: string; icon: LucideIcon; only?: Industry }> = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "agent", label: "Agent", icon: Bot, only: "hotel" },
  { key: "content", label: "Content", icon: LayoutGrid, only: "hotel" },
  { key: "booking", label: "Booking", icon: CalendarCheck, only: "hotel" },
  { key: "products", label: "Products", icon: Shirt, only: "retail" },
  { key: "size-charts", label: "Size charts", icon: Ruler, only: "retail" },
  { key: "shop-info", label: "Shop info", icon: BookOpen, only: "retail" },
  { key: "channels", label: "Channels", icon: Plug },
  { key: "members", label: "Members", icon: Users },
  { key: "activity", label: "Activity", icon: History },
];

/** Screens shared with the shop's own workspace. */
const WORKSPACE_TABS: ReadonlySet<Tab> = new Set<Tab>(["products", "size-charts", "shop-info"]);

function readTab(): Tab {
  if (typeof window === "undefined") return "overview";
  const requested = new URLSearchParams(window.location.search).get("tab");
  return TABS.some((option) => option.key === requested) ? (requested as Tab) : "overview";
}

export function NoHotelSelected() {
  const { industry } = useAdminScope();
  const words = useScopeWords();
  return (
    <div className="grid h-full place-items-center p-6">
      <EmptyState
        icon={Building2}
        title={`Select a ${words.one}`}
        description={
          industry === "retail"
            ? "Pick a shop from the list to manage its products, size charts, shop info, channels and team."
            : industry === "realty"
              ? "Pick a business from the list to manage its channels and team."
              : "Pick a hotel from the list to configure its agent, booking provider, channels and team."
        }
      />
    </div>
  );
}

export function HotelDetail() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params.slug === "string" ? params.slug : "";
  // Keyed by slug so tab and form state never leak from one hotel to the next.
  return <HotelDetailInner key={slug} slug={slug} />;
}

function HotelDetailInner({ slug }: { slug: string }) {
  const { data, isPending, error } = useHotelConfig(slug);
  const { data: me } = useMe();
  const { industry } = useAdminScope();
  const words = useScopeWords();
  const [requestedTab, setTabState] = useState<Tab>(readTab);

  function setTab(next: Tab) {
    setTabState(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  }

  if (isPending || !me) {
    return (
      <div className="space-y-4 p-6 sm:p-8">
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-10 w-full max-w-xl rounded-xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }
  // Each app manages only its own kind of business.
  if (!data || (industry && industryOf(data.hotel) !== industry)) {
    const missing = Boolean(data) || (error instanceof ApiError && error.status === 404);
    return (
      <div className="grid h-full place-items-center p-6">
        <EmptyState
          icon={Building2}
          title={missing ? `${words.One} not found` : `Couldn't load this ${words.one}`}
          description={missing ? `There is no ${words.one} at “${slug}”.` : error?.message}
        />
      </div>
    );
  }

  const kind = industryOf(data.hotel);
  const tabs = TABS.filter((option) => !option.only || option.only === kind);
  // A link to a tab this business does not have opens the overview.
  const tab = tabs.some((option) => option.key === requestedTab) ? requestedTab : "overview";

  // The workspace screens read the business from HotelContext.
  const business = {
    id: data.hotel.id,
    slug,
    name: data.hotel.name,
    status: data.hotel.status,
    industry: kind,
    role: "platform_admin" as const,
    bookingEngine: data.hotel.provider.type === "direct",
  };

  return (
    <HotelContext.Provider value={{ me, hotel: business, live: false }}>
      <div className="h-full overflow-y-auto">
        <Header config={data} />

        <div className="sticky top-0 z-10 border-b border-slate-200/70 bg-canvas/90 px-4 backdrop-blur sm:px-8">
          <nav className="-mb-px flex gap-1 overflow-x-auto" aria-label={`${kind === "retail" ? "Shop" : "Hotel"} configuration`}>
            {tabs.map((option) => {
              const Icon = option.icon;
              const active = tab === option.key;
              return (
                <button
                  key={option.key}
                  onClick={() => setTab(option.key)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition",
                    active
                      ? "border-indigo-600 text-indigo-700"
                      : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800",
                  )}
                >
                  <Icon className="size-4" />
                  {option.label}
                </button>
              );
            })}
          </nav>
        </div>

        {WORKSPACE_TABS.has(tab) ? (
          // These screens bring their own padding and grow with this page's scroll.
          <div className="mx-auto max-w-5xl">
            {tab === "products" ? <ProductsScreen /> : tab === "size-charts" ? <SizeCharts /> : <Knowledge />}
          </div>
        ) : (
          <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8">
            {tab === "overview" ? (
              <OverviewTab config={data} onOpenTab={setTab} />
            ) : tab === "agent" ? (
              <AgentTab key={JSON.stringify(data.agent)} slug={slug} agent={data.agent} />
            ) : tab === "content" ? (
              <ContentTab slug={slug} />
            ) : tab === "booking" ? (
              <BookingTab slug={slug} config={data} />
            ) : tab === "channels" ? (
              <ChannelsTab slug={slug} config={data} />
            ) : tab === "members" ? (
              <MembersTab slug={slug} />
            ) : (
              <ActivityTab slug={slug} />
            )}
          </div>
        )}
      </div>
    </HotelContext.Provider>
  );
}

function Header({ config }: { config: HotelConfig }) {
  const { hotel } = config;
  const { industry, base } = useAdminScope();
  const words = useScopeWords();
  const facts: Array<{ icon: LucideIcon; value: string | null | undefined; href?: string }> = [
    { icon: MapPin, value: hotel.address?.city },
    { icon: Clock, value: hotel.timezone },
    { icon: Globe, value: hotel.contact?.website, href: hotel.contact?.website ?? undefined },
    { icon: Mail, value: hotel.contact?.email, href: hotel.contact?.email ? `mailto:${hotel.contact.email}` : undefined },
    { icon: Phone, value: hotel.contact?.phone },
  ];

  return (
    <header className="border-b border-slate-200/70 bg-white px-4 pb-5 pt-5 sm:px-8">
      <Link
        href={base}
        className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 md:hidden"
      >
        <ArrowLeft className="size-3.5" />
        All {words.Many.toLowerCase()}
      </Link>
      <div className="flex flex-wrap items-start gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand text-lg font-semibold text-white shadow-lift">
          {initials(hotel.name)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-semibold tracking-tight text-[#1E1B4B] sm:text-2xl">{hotel.name}</h1>
            <Pill tone={hotel.status === "active" ? "emerald" : "amber"} className="capitalize">
              <span className={cn("size-1.5 rounded-full", hotel.status === "active" ? "bg-emerald-500" : "bg-amber-500")} />
              {hotel.status}
            </Pill>
            {!industry && industryOf(hotel) === "retail" ? <Pill tone="amber">Shop</Pill> : null}
            {!industry && industryOf(hotel) === "realty" ? <Pill tone="teal">Real estate</Pill> : null}
            {config.agent.orchestrator ? <Pill tone="violet">Specialist agents</Pill> : null}
          </div>
          <ChangeSlug config={config} />
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
            {facts
              .filter((fact) => fact.value)
              .map((fact) => {
                const Icon = fact.icon;
                return (
                  <li key={fact.value} className="flex min-w-0 items-center gap-1.5">
                    <Icon className="size-3.5 shrink-0 text-slate-400" />
                    {fact.href ? (
                      <a href={fact.href} target="_blank" rel="noreferrer" className="truncate hover:text-indigo-600 hover:underline">
                        {fact.value}
                      </a>
                    ) : (
                      <span className="truncate">{fact.value}</span>
                    )}
                  </li>
                );
              })}
          </ul>
        </div>
      </div>
    </header>
  );
}
