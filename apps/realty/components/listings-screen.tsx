"use client";

import { Building, Camera, ImageOff, MapPin, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Chip } from "@/components/products/chip";
import { useHotel } from "@/components/shell/hotel-context";
import { canManage, EmptyState, PageBody, PageHeader, Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  KIND_LABEL,
  KINDS,
  priceLine,
  sqftText,
  STATUS_LABEL,
  useListings,
  type Deal,
  type Kind,
  type Listing,
} from "@/lib/realty";
import { InstagramDraftsSheet } from "./instagram-drafts-sheet";
import { ListingSheet } from "./listing-sheet";

type Show = "all" | "listed" | "closed" | "draft";
const SHOW: Array<{ key: Show; label: string }> = [
  { key: "listed", label: "Available" },
  { key: "draft", label: "Drafts" },
  { key: "closed", label: "Sold / rented" },
  { key: "all", label: "All" },
];

function shown(listing: Listing, show: Show): boolean {
  if (show === "all") return true;
  if (show === "draft") return listing.status === "draft";
  if (show === "closed") return listing.status === "sold" || listing.status === "rented";
  return listing.status === "available" || listing.status === "on_hold";
}

export function ListingsScreen() {
  const { hotel: business } = useHotel();
  const editable = canManage(business.role);
  const { data, isPending } = useListings(business.slug);
  const [show, setShow] = useState<Show>("listed");
  const [deal, setDeal] = useState<Deal | null>(null);
  const [kind, setKind] = useState<Kind | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Listing | "new" | null>(null);
  const [fromInstagram, setFromInstagram] = useState(false);

  const listings = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (data ?? []).filter((listing) => {
      if (!shown(listing, show) || (deal && listing.deal !== deal) || (kind && listing.kind !== kind)) return false;
      const haystack = [listing.code, listing.title, listing.address.locality, listing.address.city, ...listing.nearby]
        .join(" ")
        .toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
  }, [data, show, deal, kind, query]);

  return (
    <PageBody>
      <PageHeader
        title="Listings"
        description="The assistant answers customers only from these: price, area and availability."
        actions={
          editable ? (
            <>
              <Button variant="outline" onClick={() => setFromInstagram(true)}>
                <Camera className="size-4" />
                From Instagram
              </Button>
              <Button onClick={() => setOpen("new")}>
                <Plus className="size-4" />
                Add listing
              </Button>
            </>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {SHOW.map((option) => (
          <Chip key={option.key} selected={show === option.key} onClick={() => setShow(option.key)}>
            {option.label}
          </Chip>
        ))}
        <span className="mx-1 h-6 w-px bg-slate-200" />
        <Chip selected={deal === "sale"} onClick={() => setDeal(deal === "sale" ? null : "sale")}>
          For sale
        </Chip>
        <Chip selected={deal === "rent"} onClick={() => setDeal(deal === "rent" ? null : "rent")}>
          For rent
        </Chip>
        <select
          className="field h-9 max-w-44"
          value={kind ?? ""}
          onChange={(event) => setKind((event.target.value || null) as Kind | null)}
          aria-label="Property type"
        >
          <option value="">All types</option>
          {KINDS.map((option) => (
            <option key={option} value={option}>
              {KIND_LABEL[option]}
            </option>
          ))}
        </select>
        <label className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input
            className="field pl-9"
            placeholder="Code, title or area"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>

      {isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-72 rounded-2xl" />
          ))}
        </div>
      ) : listings.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {listings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} onOpen={() => setOpen(listing)} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/70 bg-white shadow-soft">
          <EmptyState
            icon={Building}
            title={data?.length ? "No listings match" : "No listings yet"}
            description={
              data?.length
                ? "Try another filter or search."
                : "Add your first property. The assistant can only offer what is listed here."
            }
            action={
              editable && !data?.length ? (
                <Button onClick={() => setOpen("new")}>
                  <Plus className="size-4" />
                  Add listing
                </Button>
              ) : undefined
            }
          />
        </div>
      )}

      {open ? (
        <ListingSheet
          slug={business.slug}
          listing={open === "new" ? null : open}
          editable={editable}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {fromInstagram ? (
        <InstagramDraftsSheet
          slug={business.slug}
          onClose={() => setFromInstagram(false)}
          onOpenListing={(target) => {
            // The list refreshes after a draft is made; the sheet opens on the fresh row when it's there.
            const found = data?.find((item) => item.id === target.id);
            setFromInstagram(false);
            if (found) setOpen(found);
            else if ("code" in target) setOpen(target as Listing);
          }}
        />
      ) : null}
    </PageBody>
  );
}

const STATUS_TONE = {
  draft: "slate",
  available: "emerald",
  on_hold: "amber",
  sold: "rose",
  rented: "violet",
} as const;

function ListingCard({ listing, onOpen }: { listing: Listing; onOpen: () => void }) {
  const photo = listing.photos[0]?.url;
  const facts = [
    listing.bhk ? `${listing.bhk} BHK` : null,
    sqftText(listing.areas?.builtUp ?? listing.areas?.plot),
    listing.subtype,
  ].filter(Boolean);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group overflow-hidden rounded-2xl border border-slate-200/70 bg-white text-left shadow-soft transition hover:ring-1 hover:ring-indigo-200"
    >
      <div className="relative aspect-[16/10] bg-slate-100">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center text-slate-400">
            <ImageOff className="size-6" aria-hidden />
          </div>
        )}
        <span className="absolute top-2 left-2 rounded-md bg-white/90 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
          {listing.code}
        </span>
        <span className="absolute top-2 right-2">
          <Pill tone={STATUS_TONE[listing.status]}>{STATUS_LABEL[listing.status]}</Pill>
          {listing.source === "supabase" ? <Pill tone="teal">Supabase</Pill> : null}
        </span>
      </div>
      <div className="space-y-1 p-4">
        <p className="text-xs font-medium text-indigo-700 uppercase">
          {listing.deal === "sale" ? "For sale" : "For rent"} · {KIND_LABEL[listing.kind]}
        </p>
        <p className="line-clamp-1 font-semibold text-slate-900">{listing.title}</p>
        <p className="text-lg font-semibold text-slate-900">{priceLine(listing)}</p>
        {facts.length ? <p className="text-sm text-slate-600">{facts.join(" · ")}</p> : null}
        <p className="flex items-center gap-1 text-sm text-slate-500">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">
            {listing.address.locality}, {listing.address.city}
          </span>
          {listing.pin ? null : <span className="ml-auto shrink-0 text-xs text-amber-700">No map pin</span>}
        </p>
      </div>
    </button>
  );
}
