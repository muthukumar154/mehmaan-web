import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, post } from "./api";
import { shrinkPhoto } from "./products";
import type { LeadRequirement } from "./workspace";

/* ── Types (mirror mehmaan-api src/realty/listings) ── */

export const DEALS = ["sale", "rent"] as const;
export const KINDS = ["flat", "house", "villa", "plot", "commercial"] as const;
export const STATUSES = ["draft", "available", "on_hold", "sold", "rented"] as const;
export const AREA_UNITS = ["sqft", "sqyd", "sqm", "cent", "ground", "gunta", "acre"] as const;
export type Deal = (typeof DEALS)[number];
export type Kind = (typeof KINDS)[number];
export type ListingStatus = (typeof STATUSES)[number];
export type AreaUnit = (typeof AREA_UNITS)[number];

export const KIND_LABEL: Record<Kind, string> = {
  flat: "Flat / apartment",
  house: "Independent house",
  villa: "Villa",
  plot: "Plot / land",
  commercial: "Commercial",
};
export const STATUS_LABEL: Record<ListingStatus, string> = {
  draft: "Draft",
  available: "Available",
  on_hold: "On hold",
  sold: "Sold",
  rented: "Rented",
};
export const UNIT_LABEL: Record<AreaUnit, string> = {
  sqft: "sq ft",
  sqyd: "sq yd",
  sqm: "sq m",
  cent: "cents",
  ground: "grounds",
  gunta: "guntas",
  acre: "acres",
};
/** Square feet per unit, as the API converts. */
export const SQFT_PER: Record<AreaUnit, number> = {
  sqft: 1,
  sqyd: 9,
  sqm: 10.7639,
  cent: 435.6,
  ground: 2400,
  gunta: 1089,
  acre: 43_560,
};

export interface MapPin {
  url: string;
  lat: number;
  lng: number;
}

export interface Listing {
  id: string;
  code: string;
  status: ListingStatus;
  deal: Deal;
  kind: Kind;
  subtype: string | null;
  title: string;
  description: string | null;
  /** Paise. */
  price: number | null;
  rent: number | null;
  deposit: number | null;
  maintenance: number | null;
  /** Square feet. */
  areas: { builtUp: number | null; carpet: number | null; plot: number | null } | null;
  bhk: number | null;
  bathrooms: number | null;
  floor: number | null;
  totalFloors: number | null;
  facing: string | null;
  furnishing: "unfurnished" | "semi" | "full" | null;
  parking: string | null;
  amenities: string[];
  approvals: string[];
  possession: string | null;
  availableFrom: string | null;
  project: string | null;
  builder: string | null;
  address: { line1: string | null; locality: string; city: string; pincode: string | null };
  nearby: string[];
  pin: MapPin | null;
  photoFileIds: string[];
  photos: Array<{ fileId: string; url: string }>;
  owner: { name: string | null; phone: string | null; notes: string | null } | null;
  source: "manual" | "instagram" | "supabase";
  createdAt: string;
  updatedAt: string;
}

type Area = { value: number; unit: AreaUnit } | null;

export interface ListingInput {
  code?: string | null;
  status: ListingStatus;
  deal: Deal;
  kind: Kind;
  subtype: string | null;
  title: string;
  description: string | null;
  price: number | null;
  rent: number | null;
  deposit: number | null;
  maintenance: number | null;
  areas: { builtUp: Area; carpet: Area; plot: Area };
  bhk: number | null;
  bathrooms: number | null;
  floor: number | null;
  totalFloors: number | null;
  facing: string | null;
  furnishing: Listing["furnishing"];
  parking: string | null;
  amenities: string[];
  approvals: string[];
  possession: string | null;
  availableFrom: string | null;
  project: string | null;
  builder: string | null;
  address: Listing["address"];
  nearby: string[];
  mapUrl: string | null;
  photoFileIds: string[];
  owner: Listing["owner"];
}

export interface Landmark {
  name: string;
  aliases: string[];
  pin: MapPin;
}

/* ── Money and area ── */

/** Paise → "₹45 lakh", "₹1.2 crore", "₹18,000". */
export function rupeesText(paise: number | null | undefined): string {
  if (paise == null) return "—";
  const rupees = paise / 100;
  const trim = (value: number) => String(Math.round(value * 100) / 100);
  if (rupees >= 1_00_00_000) return `₹${trim(rupees / 1_00_00_000)} crore`;
  if (rupees >= 1_00_000) return `₹${trim(rupees / 1_00_000)} lakh`;
  return `₹${Math.round(rupees).toLocaleString("en-IN")}`;
}

export function sqftText(sqft: number | null | undefined): string | null {
  return sqft ? `${Math.round(sqft).toLocaleString("en-IN")} sq ft` : null;
}

/** The headline price of a listing: sale price, or rent a month. */
export function priceLine(listing: Pick<Listing, "deal" | "price" | "rent">): string {
  return listing.deal === "sale" ? rupeesText(listing.price) : `${rupeesText(listing.rent)}/month`;
}

/* ── Queries ── */

const keys = {
  listings: (slug: string) => ["realty", slug, "listings"] as const,
  landmarks: (slug: string) => ["realty", slug, "landmarks"] as const,
};
const base = (slug: string) => `/api/hotels/${slug}/realty`;

export function useListings(slug: string) {
  return useQuery({
    queryKey: keys.listings(slug),
    queryFn: () => api<Listing[]>(`${base(slug)}/listings`),
    enabled: Boolean(slug),
  });
}

export function useListingActions(slug: string) {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: keys.listings(slug) });
  return {
    save: useMutation({
      mutationFn: ({ id, input }: { id: string | null; input: ListingInput }) =>
        id
          ? api<Listing>(`${base(slug)}/listings/${id}`, { method: "PUT", body: JSON.stringify(input) })
          : post<Listing>(`${base(slug)}/listings`, input),
      onSuccess: refresh,
    }),
    status: useMutation({
      mutationFn: ({ id, status }: { id: string; status: ListingStatus }) =>
        api<Listing>(`${base(slug)}/listings/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api<void>(`${base(slug)}/listings/${id}`, { method: "DELETE" }),
      onSuccess: refresh,
    }),
  };
}

/* ── Instagram: new posts become draft listings ──────────────────── */

export interface InstagramPost {
  id: string;
  caption: string | null;
  isReel: boolean;
  /** Meta's link; it expires, so it is only shown, never kept. */
  thumbnailUrl: string | null;
  permalink: string | null;
  postedAt: string | null;
  /** The listing made from this post, or the one it was posted from. */
  listing: { id: string; code: string; title: string; status: ListingStatus } | null;
  /** Posted from the Posts page. */
  madeHere: boolean;
}

export interface InstagramCheck {
  connected: boolean;
  /** The first check only notes the time, so older posts are not imported. */
  first: boolean;
  created: Array<{ id: string; code: string; title: string }>;
  failed: number;
}

export function useInstagramPosts(slug: string, enabled: boolean) {
  return useQuery({
    queryKey: ["realty", slug, "instagram"],
    queryFn: () => api<{ posts: InstagramPost[] }>(`${base(slug)}/instagram/posts`),
    enabled: enabled && Boolean(slug),
    retry: false,
  });
}

export function useInstagramDrafts(slug: string) {
  const client = useQueryClient();
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: keys.listings(slug) }),
      client.invalidateQueries({ queryKey: ["realty", slug, "instagram"] }),
    ]);
  return {
    check: useMutation({
      mutationFn: () => post<InstagramCheck>(`${base(slug)}/instagram/check`),
      onSuccess: refresh,
    }),
    draft: useMutation({
      mutationFn: (mediaId: string) => post<Listing>(`${base(slug)}/instagram/posts/${mediaId}/draft`),
      onSuccess: refresh,
    }),
  };
}

/* ── Supabase: listings synced from the client's own table ──────── */

/** Mirrors FIELDS in mehmaan-api src/realty/supabase/mapping.ts. */
export const SYNC_FIELDS = [
  { key: "title", label: "Title", group: "Basics" },
  { key: "code", label: "Code", group: "Basics" },
  { key: "deal", label: "Sale or rent", group: "Basics", choices: DEALS },
  { key: "kind", label: "Property type", group: "Basics", choices: KINDS },
  { key: "status", label: "Status", group: "Basics", choices: STATUSES },
  { key: "description", label: "Description", group: "Basics" },
  { key: "price", label: "Sale price", group: "Price", money: true },
  { key: "rent", label: "Rent a month", group: "Price", money: true },
  { key: "deposit", label: "Deposit", group: "Price", money: true },
  { key: "maintenance", label: "Maintenance", group: "Price", money: true },
  { key: "bhk", label: "BHK", group: "Details" },
  { key: "bathrooms", label: "Bathrooms", group: "Details" },
  { key: "builtUp", label: "Built-up area", group: "Details", area: true },
  { key: "carpet", label: "Carpet area", group: "Details", area: true },
  { key: "plot", label: "Plot area", group: "Details", area: true },
  { key: "floor", label: "Floor", group: "Details" },
  { key: "totalFloors", label: "Total floors", group: "Details" },
  { key: "furnishing", label: "Furnishing", group: "Details", choices: ["unfurnished", "semi", "full"] },
  { key: "facing", label: "Facing", group: "Details" },
  { key: "parking", label: "Parking", group: "Details" },
  { key: "amenities", label: "Amenities", group: "Details" },
  { key: "project", label: "Project", group: "Details" },
  { key: "builder", label: "Builder", group: "Details" },
  { key: "line1", label: "Address", group: "Location" },
  { key: "locality", label: "Area / locality", group: "Location" },
  { key: "city", label: "City", group: "Location" },
  { key: "pincode", label: "PIN code", group: "Location" },
  { key: "mapUrl", label: "Google Maps link", group: "Location" },
  { key: "lat", label: "Latitude", group: "Location" },
  { key: "lng", label: "Longitude", group: "Location" },
  { key: "photos", label: "Photo links", group: "Photos" },
] as const satisfies ReadonlyArray<{
  key: string;
  label: string;
  group: string;
  choices?: readonly string[];
  money?: boolean;
  area?: boolean;
}>;
export type SyncField = (typeof SYNC_FIELDS)[number]["key"];
export const MONEY_UNITS = ["rupees", "lakh", "crore"] as const;

export interface SyncFieldMap {
  column: string;
  unit?: string;
  /** Their value (as one lower-case word) → ours. */
  values?: Record<string, string>;
}
export type SyncMapping = Partial<Record<SyncField, SyncFieldMap>>;

export interface SyncResult {
  created: number;
  updated: number;
  unchanged: number;
  hidden: number;
  restored: number;
  failed: number;
  problems: string[];
}

export interface SupabaseStatus {
  connected: boolean;
  url: string | null;
  table: string | null;
  idColumn: string | null;
  mapping: SyncMapping | null;
  enabled: boolean;
  keySaved: boolean;
  lastSyncAt: string | null;
  lastResult: SyncResult | null;
}

export interface SupabaseColumns {
  columns: string[];
  sample: Array<Record<string, unknown>>;
  mapping: SyncMapping;
  idColumn: string | null;
}

export interface SyncPreviewRow {
  input: (ListingInput & { status: ListingStatus }) | null;
  photoUrls: string[];
  problems: string[];
}

/** Their value as the API compares it: "Semi-Furnished" → "semifurnished". */
export const syncValueKey = (value: unknown) =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? String(value).toLowerCase().replace(/[^a-z0-9]/g, "")
    : "";

const supabaseKey = (slug: string) => ["realty", slug, "supabase"] as const;

export function useSupabaseStatus(slug: string) {
  return useQuery({
    queryKey: supabaseKey(slug),
    queryFn: () => api<SupabaseStatus>(`${base(slug)}/supabase`),
    enabled: Boolean(slug),
  });
}

export function useSupabaseColumns(slug: string, enabled: boolean) {
  return useQuery({
    queryKey: [...supabaseKey(slug), "columns"],
    queryFn: () => api<SupabaseColumns>(`${base(slug)}/supabase/columns`),
    enabled: enabled && Boolean(slug),
    retry: false,
    staleTime: Infinity,
  });
}

export function useSupabaseActions(slug: string) {
  const client = useQueryClient();
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: supabaseKey(slug) }),
      client.invalidateQueries({ queryKey: keys.listings(slug) }),
    ]);
  const url = `${base(slug)}/supabase`;
  return {
    connect: useMutation({
      mutationFn: (input: { url: string; table: string; key: string | null }) =>
        api<SupabaseStatus>(`${url}/connection`, { method: "PUT", body: JSON.stringify(input) }),
      onSuccess: refresh,
    }),
    preview: useMutation({
      mutationFn: (mapping: SyncMapping) => post<{ rows: SyncPreviewRow[] }>(`${url}/preview`, { mapping }),
    }),
    save: useMutation({
      mutationFn: (input: { mapping: SyncMapping; idColumn: string }) =>
        api<SupabaseStatus>(`${url}/mapping`, { method: "PUT", body: JSON.stringify(input) }),
      onSuccess: refresh,
    }),
    sync: useMutation({
      mutationFn: () => post<SyncResult>(`${url}/sync`),
      onSuccess: refresh,
    }),
    disconnect: useMutation({
      mutationFn: () => api<{ ok: boolean }>(`${url}/connection`, { method: "DELETE" }),
      onSuccess: refresh,
    }),
  };
}

export async function uploadListingPhoto(slug: string, file: File): Promise<{ fileId: string; url: string }> {
  const photo = await shrinkPhoto(file);
  return api(`${base(slug)}/photos`, {
    method: "POST",
    body: photo,
    headers: {
      "content-type": "image/jpeg",
      "x-filename": `${file.name.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "-").slice(0, 80) || "photo"}.jpg`,
    },
  });
}

/** Where a pasted Maps link points; throws with a readable message when it can't be read. */
export function checkMapPin(slug: string, url: string): Promise<{ lat: number; lng: number }> {
  return post(`${base(slug)}/map-pin`, { url });
}

export function useLandmarks(slug: string) {
  return useQuery({
    queryKey: keys.landmarks(slug),
    queryFn: () => api<Landmark[]>(`${base(slug)}/landmarks`),
    enabled: Boolean(slug),
  });
}

export function useSaveLandmarks(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (landmarks: Array<{ name: string; aliases: string[]; url: string }>) =>
      api<Landmark[]>(`${base(slug)}/landmarks`, { method: "PUT", body: JSON.stringify({ landmarks }) }),
    onSuccess: (saved) => client.setQueryData(keys.landmarks(slug), saved),
  });
}

/* ── Leads ── */

const TIMELINE_LABEL = {
  now: "Right away",
  "3_months": "Within 3 months",
  "6_months": "Within 6 months",
  later: "Later",
} as const;

/** "Rent · 2/3 BHK flat · Anna Nagar · up to ₹25,000"; empty when nothing is known. */
export function requirementSummary(want: LeadRequirement | null): string[] {
  if (!want) return [];
  const budget =
    want.budgetMin != null && want.budgetMax != null
      ? `${rupeesText(want.budgetMin)} – ${rupeesText(want.budgetMax)}`
      : want.budgetMax != null
        ? `up to ${rupeesText(want.budgetMax)}`
        : want.budgetMin != null
          ? `from ${rupeesText(want.budgetMin)}`
          : null;
  const kinds = want.kinds.map((kind) => (kind in KIND_LABEL ? KIND_LABEL[kind as Kind] : kind).toLowerCase());
  const what = [want.bhk.length ? `${want.bhk.join("/")} BHK` : null, kinds.join(" or ") || null]
    .filter(Boolean)
    .join(" ");
  return [
    want.deal === "rent" ? "Rent" : want.deal === "sale" ? "Buy" : null,
    what || null,
    want.localities.length ? want.localities.join(", ") : null,
    want.near ? `near ${want.near}` : null,
    budget ? `${budget}${want.deal === "rent" ? "/month" : ""}` : null,
  ].filter((part): part is string => Boolean(part));
}

/** The qualifying answers beyond the search: timeline, loan, purpose. */
export function requirementExtras(want: LeadRequirement | null): string[] {
  if (!want) return [];
  return [
    want.timeline ? TIMELINE_LABEL[want.timeline] : null,
    want.loan ? (want.loan === "yes" ? "Needs home loan" : "No loan") : null,
    want.purpose ? (want.purpose === "self" ? "Own use" : "Investment") : null,
  ].filter((part): part is string => Boolean(part));
}
