"use client";

import { Building2, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { EmptyState, Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { initials } from "@/lib/format";
import { industryOf } from "@/lib/industry";
import { useAdminOverview } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { CreateHotel } from "./platform-pages";
import { useAdminScope, useScopeWords } from "./scope";

/**
 * Hotels section frame: a searchable list on the left, the selected hotel on
 * the right. On small screens only one of the two is shown at a time.
 */
export function HotelsFrame({ children }: { children: ReactNode }) {
  const params = useParams<{ slug?: string }>();
  const selected = typeof params.slug === "string" ? params.slug : null;

  return (
    <div className="flex h-full min-h-0">
      <div
        className={cn(
          "h-full w-full shrink-0 border-slate-200/70 bg-white md:w-80 md:border-r",
          selected ? "hidden md:block" : "block",
        )}
      >
        <HotelList selected={selected} />
      </div>
      <div className={cn("min-w-0 flex-1", selected ? "block" : "hidden md:block")}>{children}</div>
    </div>
  );
}

function HotelList({ selected }: { selected: string | null }) {
  const { data, isPending } = useAdminOverview();
  const { industry, base } = useAdminScope();
  const words = useScopeWords();
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const all = useMemo(
    () => (data?.hotels ?? []).filter((hotel) => !industry || industryOf(hotel) === industry),
    [data, industry],
  );
  const hotels = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return all;
    return all.filter(
      (hotel) =>
        hotel.name.toLowerCase().includes(needle) ||
        hotel.slug.includes(needle) ||
        (hotel.address?.city ?? "").toLowerCase().includes(needle),
    );
  }, [all, query]);

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 border-b border-slate-100 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">{words.Many}</h1>
            <p className="text-xs text-slate-500">
              {data
                ? `${all.length} total · ${all.filter((hotel) => hotel.status === "active").length} active`
                : "Loading…"}
            </p>
          </div>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="size-4" />
            Add {words.one}
          </Button>
        </div>
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            className="field pl-9!"
            placeholder="Search by name, slug or city"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={`Search ${words.Many.toLowerCase()}`}
          />
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {isPending ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : hotels.length ? (
          <ul className="p-2">
            {hotels.map((hotel) => {
              const active = hotel.slug === selected;
              return (
                <li key={hotel.id}>
                  <Link
                    href={`${base}/${hotel.slug}`}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 transition",
                      active ? "bg-indigo-50 ring-1 ring-indigo-100" : "hover:bg-slate-50",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-xl text-xs font-semibold",
                        active ? "bg-brand text-white" : "bg-slate-100 text-slate-600",
                      )}
                    >
                      {initials(hotel.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-900">{hotel.name}</span>
                        {!industry && industryOf(hotel) === "retail" ? <Pill tone="amber">Shop</Pill> : null}
                        {!industry && industryOf(hotel) === "realty" ? <Pill tone="teal">Real estate</Pill> : null}
                      </span>
                      <span className="block truncate font-mono text-[11px] text-slate-500">{hotel.slug}</span>
                    </span>
                    <span
                      className={cn(
                        "size-2 shrink-0 rounded-full",
                        hotel.status === "active" ? "bg-emerald-500" : "bg-slate-300",
                      )}
                      title={hotel.status}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon={Building2}
            title={query ? `No ${words.one} matches` : `No ${words.Many.toLowerCase()} yet`}
            description={query ? "Try another name, slug or city." : `Add the first ${words.one} to get started.`}
          />
        )}
      </div>

      <CreateHotel open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
