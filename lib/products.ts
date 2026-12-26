"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { CodedProduct } from "./photo-names";

/** A shop's catalogue. Mirrors mehmaan-api `src/retail/products`. Money is in paise. */

export interface ProductField {
  key: string;
  label: string;
  options?: string[];
}

export const TYPE_GROUPS = ["Women", "Men", "Kids", "Accessories"] as const;

export interface ProductType {
  id: string;
  label: string;
  /** Null for a type the shop made itself. */
  group: (typeof TYPE_GROUPS)[number] | null;
  prefix: string;
  sizes: string[];
  /** Sizes follow body measurements, so it has a size chart. */
  chart: boolean;
  fields: ProductField[];
  /** Offered for new products. */
  enabled: boolean;
  custom: boolean;
  /** How many products have this type. */
  products: number;
  /** The code a new product of this type gets when none is typed. */
  nextCode: string;
}

/** A type the shop makes itself. */
export interface OwnTypeInput {
  name: string;
  prefix: string;
  sizes: string[];
  chart: boolean;
}

export interface SizeChartRow {
  size: string;
  bustMin: number | null;
  bustMax: number | null;
  waistMin: number | null;
  waistMax: number | null;
  hipMin: number | null;
  hipMax: number | null;
}

export interface ProductSetup {
  types: ProductType[];
  sizeCharts: Array<{ type: string; rows: SizeChartRow[] }>;
  limits: { products: number; photos: number; variants: number; sizeRows: number; ownTypes: number; typeSizes: number; pageSize: number };
}

export interface ProductPhoto {
  fileId: string;
  url: string;
  /** The colour it shows, when the owner marked it. */
  colour?: string | null;
}

/** What AI saw in the photos. Suggestions: nothing is saved. */
export interface PhotoDetails {
  type: string;
  name: string | null;
  description: string | null;
  attributes: Record<string, string>;
  photoColours: Array<{ fileId: string; colour: string }>;
}

/** Most photos AI looks at; mirrors MAX_PHOTOS in the API. */
export const PHOTOS_READ = 4;

export interface Variant {
  id: string;
  colour: string;
  size: string;
  inStock: boolean;
  /** Null when the shop does not count pieces. */
  count: number | null;
}

export interface Product {
  id: string;
  code: string;
  type: string;
  name: string;
  description: string | null;
  price: number;
  offerPrice: number | null;
  attributes: Record<string, string>;
  sizeChart: SizeChartRow[];
  active: boolean;
  photos: ProductPhoto[];
  variants: Variant[];
}

export interface ProductPage {
  products: Product[];
  total: number;
  page: number;
  pageSize: number;
  /** Before any filter. */
  shopTotal: number;
}

export interface ProductInput {
  code?: string;
  type: string;
  name: string;
  description: string | null;
  price: number;
  offerPrice: number | null;
  photoFileIds: string[];
  /** Only the photos marked with a colour. */
  photoColours: Array<{ fileId: string; colour: string }>;
  attributes: Record<string, string>;
  sizeChart: SizeChartRow[];
  active: boolean;
  /** Without stock: the server keeps what staff set meanwhile. */
  /** Without stock, a size keeps what it has and a new size is in stock. */
  variants: Array<{ colour: string; size: string; inStock?: boolean; count?: number | null }>;
}

/** One row of a shop's own list. `cells` by field, `details` by detail key. */
export interface ImportRow {
  row: number;
  cells: Record<string, string>;
  details: Record<string, string>;
}

/** Null means "keep what the shop has". */
export interface ImportItem {
  isNew: boolean;
  code: string;
  type: string;
  name: string | null;
  description: string | null;
  price: number | null;
  offerPrice: number | null;
  attributes: Record<string, string>;
  variants: Array<{ colour: string; size: string; inStock?: boolean; count?: number | null }>;
}

export interface ImportPlan {
  products: Array<ImportItem & { rows: number[]; notes: string[] }>;
  errors: Array<{ rows: number[]; name: string; reason: string }>;
  unknownTypes: string[];
}

export interface ImportResult {
  code: string;
  status: "created" | "updated" | "skipped" | "failed";
  reason?: string;
}

/** Products in one request; mirrors IMPORT_LIMITS.batch in the API. */
export const IMPORT_BATCH = 50;

export interface ProductFilters {
  q: string;
  type: string;
  stock: "" | "in" | "out";
  page: number;
}

export type StockChange = { variantId: string; inStock?: boolean; count?: number | null };

/** Ready-made types by group, then the shop's own. Empty groups are left out. */
export function byGroup(types: ProductType[]): Array<{ label: string; types: ProductType[] }> {
  return [
    ...TYPE_GROUPS.map((group) => ({ label: group, types: types.filter((type) => type.group === group) })),
    { label: "Your own types", types: types.filter((type) => !type.group) },
  ].filter((group) => group.types.length);
}

/** "Kurta" alone could be a woman's: outside its group it needs the word. */
export const fullTypeName = (type: ProductType) => (type.group === "Men" ? `Men's ${type.label.toLowerCase()}` : type.label);

export const isAvailable = (variant: Variant) => variant.inStock && variant.count !== 0;

/** Sizes under their colour, in the shop's order. */
export function byColour<T extends { colour: string }>(variants: T[]): Array<{ colour: string; variants: T[] }> {
  const groups: Array<{ colour: string; variants: T[] }> = [];
  for (const variant of variants) {
    const group = groups.find((candidate) => candidate.colour === variant.colour);
    if (group) group.variants.push(variant);
    else groups.push({ colour: variant.colour, variants: [variant] });
  }
  return groups;
}

const keys = {
  all: (slug: string) => ["products", slug] as const,
  list: (slug: string, filters: ProductFilters) => ["products", slug, "list", filters] as const,
  setup: (slug: string) => ["products", slug, "setup"] as const,
  codes: (slug: string) => ["products", slug, "codes"] as const,
  searchStatus: (slug: string) => ["products", slug, "search-status"] as const,
};

/** How many products customers can find by what they describe, and by a photo. */
export interface SearchStatus {
  products: number;
  ready: number;
  /** Search by photo. Off when the server has no photo reader. */
  /** `online`: the photo reader answers now (older servers leave it out). */
  photos?: { enabled: boolean; online?: boolean; products: number; ready: number };
}

const photosUpdating = (status: SearchStatus) =>
  Boolean(status.photos?.enabled && status.photos.ready < status.photos.products);

/** Checked again every few seconds while products are still being updated. */
export function useSearchStatus(slug: string) {
  return useQuery({
    queryKey: keys.searchStatus(slug),
    queryFn: () => api<SearchStatus>(`/api/hotels/${slug}/products/search-status`),
    refetchInterval: (query) => {
      const status = query.state.data;
      return status && (status.ready < status.products || photosUpdating(status)) ? 8_000 : false;
    },
    retry: false,
  });
}

export function useProducts(slug: string, filters: ProductFilters, enabled = true) {
  return useQuery({
    enabled,
    queryKey: keys.list(slug, filters),
    queryFn: () => {
      const query = new URLSearchParams({ page: String(filters.page) });
      if (filters.q.trim()) query.set("q", filters.q.trim());
      if (filters.type) query.set("type", filters.type);
      if (filters.stock) query.set("stock", filters.stock);
      return api<ProductPage>(`/api/hotels/${slug}/products?${query.toString()}`);
    },
    placeholderData: keepPreviousData,
  });
}

export function useProductSetup(slug: string) {
  return useQuery({
    queryKey: keys.setup(slug),
    queryFn: () => api<ProductSetup>(`/api/hotels/${slug}/products/setup`),
  });
}

export function useProductCodes(slug: string) {
  return useQuery({
    queryKey: keys.codes(slug),
    queryFn: () => api<CodedProduct[]>(`/api/hotels/${slug}/products/codes`),
  });
}

export function useProductActions(slug: string) {
  const client = useQueryClient();
  const base = `/api/hotels/${slug}/products`;
  const send = <T>(method: string, path: string, body?: unknown) =>
    api<T>(`${base}${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  const refresh = () => client.invalidateQueries({ queryKey: keys.all(slug) });
  const saveSetup = (setup: ProductSetup) => client.setQueryData(keys.setup(slug), setup);

  return {
    refresh,
    checkImport: useMutation({
      mutationFn: (input: { rows: ImportRow[]; defaultType: string | null; typeNames: Record<string, string> }) =>
        send<ImportPlan>("POST", "/import/check", input),
    }),
    /** Called once per batch; `refresh` when all are done. */
    importBatch: (input: { items: ImportItem[]; existing: "skip" | "update"; active: boolean }) =>
      send<{ results: ImportResult[] }>("POST", "/import", input),
    addPhotos: (id: string, photoFileIds: string[], photoColours: Array<{ fileId: string; colour: string }> = []) =>
      send<{ code: string; added: number }>("POST", `/${id}/photos`, { photoFileIds, photoColours }),
    create: useMutation({
      mutationFn: (input: ProductInput) => send<Product>("POST", "", input),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: Partial<ProductInput> }) =>
        send<Product>("PATCH", `/${id}`, patch),
      onSuccess: refresh,
    }),
    setStock: useMutation({
      mutationFn: ({ id, changes }: { id: string; changes: StockChange[] }) =>
        send<Product>("PATCH", `/${id}/stock`, { changes }),
      // Also after an error: the size may have been removed meanwhile.
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => send<{ ok: boolean }>("DELETE", `/${id}`),
      onSuccess: refresh,
    }),
    setSizeChart: useMutation({
      mutationFn: ({ type, rows }: { type: string; rows: SizeChartRow[] }) =>
        send<ProductSetup>("PUT", `/size-charts/${type}`, { rows }),
      onSuccess: saveSetup,
    }),
    readPhotos: useMutation({
      mutationFn: (input: { photoFileIds: string[]; type: string | null }) =>
        send<PhotoDetails>("POST", "/photo-details", input),
    }),
    switchType: useMutation({
      mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
        send<ProductSetup>("PUT", `/types/${id}/enabled`, { enabled }),
      onSuccess: saveSetup,
    }),
    saveType: useMutation({
      mutationFn: ({ id, input }: { id: string | null; input: OwnTypeInput }) =>
        id ? send<ProductSetup>("PATCH", `/types/${id}`, input) : send<ProductSetup>("POST", "/types", input),
      onSuccess: saveSetup,
    }),
    removeType: useMutation({
      mutationFn: (id: string) => send<ProductSetup>("DELETE", `/types/${id}`),
      onSuccess: saveSetup,
    }),
  };
}

const LONGEST_SIDE = 1_600;

/** Phone photos are often over the 5 MB limit; this also drops their location data. */
async function shrinkPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name} can't be opened. Use a JPEG or PNG photo.`);
  });
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't prepare photos.");
  // JPEG has no transparency: without this, see-through areas turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(`${file.name} couldn't be prepared.`))),
      "image/jpeg",
      0.85,
    ),
  );
}

export async function uploadProductPhoto(slug: string, file: File): Promise<ProductPhoto> {
  const photo = await shrinkPhoto(file);
  return api<ProductPhoto>(`/api/hotels/${slug}/products/photos`, {
    method: "POST",
    body: photo,
    headers: {
      "content-type": "image/jpeg",
      // Headers are ASCII only.
      "x-filename": `${file.name.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "-").slice(0, 80) || "photo"}.jpg`,
    },
  });
}

/** A product like the photo: `same` is the one a customer would be shown alone. */
export interface PhotoFind {
  match: "sure" | "similar" | "none";
  items: Array<{
    id: string;
    code: string;
    name: string;
    photoUrl: string | null;
    score: number;
    closeness: "same" | "similar" | "far";
  }>;
}

/** The shop's products most like a photo, as a customer's photo is matched. Nothing is saved. */
export async function findByPhoto(slug: string, file: File): Promise<PhotoFind> {
  const photo = await shrinkPhoto(file);
  return api<PhotoFind>(`/api/hotels/${slug}/products/search-by-photo`, {
    method: "POST",
    body: photo,
    headers: { "content-type": "image/jpeg" },
  });
}

// ── Instagram ──────────────────────────────────────────────────────────

export interface InstagramPostSummary {
  id: string;
  caption: string | null;
  mediaType: string;
  isReel: boolean;
  /** Meta's link, for the grid only: it expires. */
  thumbnailUrl: string | null;
  permalink: string | null;
  postedAt: string | null;
  photoCount: number;
  linked: { productId: string; code: string; name: string } | null;
}

/** One post, read and with its photos copied. Nothing is saved yet. */
export interface InstagramDraft {
  mediaId: string;
  permalink: string | null;
  mediaType: string;
  caption: string | null;
  photos: Array<{ fileId: string; url: string; colour: string | null }>;
  cells: Partial<Record<"code" | "name" | "type" | "price" | "offerPrice" | "colour" | "size" | "description", string>>;
  details: Record<string, string>;
  match: { productId: string; code: string; name: string; linked: boolean } | null;
  ai: "used" | "limit" | "failed" | "off";
  notes: string[];
}

export interface InstagramPostLink {
  mediaId: string;
  permalink: string | null;
  mediaType: string;
  photoFileIds: string[];
  photoColours: Array<{ fileId: string; colour: string }>;
}

export interface InstagramSaveResult {
  mediaId: string;
  status: "created" | "linked" | "failed" | "skipped";
  code?: string;
  productId?: string;
  reason?: string;
}

/** Posts in one save; mirrors POST_SAVE_LIMIT in the API. */
export const INSTAGRAM_BATCH = 50;

export function useInstagramActions(slug: string) {
  const client = useQueryClient();
  const base = `/api/hotels/${slug}/products/instagram`;
  const send = <T>(method: string, path: string, body?: unknown) =>
    api<T>(`${base}${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  return {
    posts: (after: string | null) =>
      api<{ posts: InstagramPostSummary[]; next: string | null }>(
        `${base}/posts${after ? `?after=${encodeURIComponent(after)}` : ""}`,
      ),
    read: (mediaId: string, useAi: boolean) => send<InstagramDraft>("POST", `/posts/${mediaId}/read`, { useAi }),
    save: (input: {
      create: Array<{ item: ImportItem & { isNew: true }; post: InstagramPostLink }>;
      link: Array<{ productId: string; post: InstagramPostLink }>;
    }) => send<{ results: InstagramSaveResult[] }>("POST", "/save", input),
    unlink: useMutation({
      mutationFn: (mediaId: string) => send<{ ok: boolean }>("DELETE", `/posts/${mediaId}/link`),
      onSuccess: () => client.invalidateQueries({ queryKey: ["products", slug, "instagram"] }),
    }),
  };
}

/** The Instagram posts that show this product. */
export function useLinkedPosts(slug: string, productId: string | null) {
  return useQuery({
    enabled: Boolean(productId),
    queryKey: ["products", slug, "instagram", productId],
    queryFn: () =>
      api<Array<{ mediaId: string; permalink: string | null; mediaType: string }>>(
        `/api/hotels/${slug}/products/instagram/linked/${productId}`,
      ),
  });
}
