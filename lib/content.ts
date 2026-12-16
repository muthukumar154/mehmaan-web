"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, post } from "./api";

/**
 * Structured content (catalogue) for platform admins: categories, items with
 * photos and PDFs, and a "test as guest" preview. Every write is
 * `platform:manage` on the API and audit-logged there.
 */

export const CONTENT_LIMITS = {
  categoryName: 60,
  categoryDescription: 300,
  itemTitle: 80,
  shortDescription: 120,
  details: 5_000,
  images: 10,
  pdfs: 3,
} as const;

export type AssetKind = "image" | "pdf";

export interface ContentAssetView {
  fileId: string;
  kind: AssetKind;
  caption: string | null;
  url: string | null;
  name: string | null;
}

export interface ContentItemView {
  id: string;
  categoryId: string;
  title: string;
  shortDescription: string;
  details: string;
  enabled: boolean;
  sortOrder: number;
  assets: ContentAssetView[];
}

export interface ContentCategoryView {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  enabled: boolean;
  sortOrder: number;
  items: ContentItemView[];
}

export interface ItemInput {
  title: string;
  shortDescription: string;
  details: string | null;
  enabled: boolean;
  assets: Array<{ fileId: string; kind: AssetKind; caption: string | null }>;
}

export interface UploadedFile {
  id: string;
  kind: AssetKind;
  name: string;
  size: number;
  url: string;
}

/** Channel-neutral catalogue answer, as the guest would get it. */
export interface ContentPayload {
  kind: "category" | "item" | "rooms";
  categoryId: string;
  categoryName: string;
  itemIds: string[];
  intro: string;
  cards: Array<{ id: string; itemId: string; title: string; subtitle: string; imageUrl: string | null; value: string }>;
  images: Array<{ url: string; caption: string | null }>;
  document: { url: string; filename: string; label: string } | null;
}

export type PreviewResult =
  | { matched: false; reason: string }
  | { matched: true; kind: "category" | "item"; reply: string; content: ContentPayload };

const key = (slug: string) => ["admin", "hotel", slug, "content"] as const;

export function useCatalogue(slug: string) {
  return useQuery({
    queryKey: key(slug),
    queryFn: () =>
      api<{ categories: ContentCategoryView[] }>(`/api/admin/hotels/${slug}/content`).then(
        (response) => response.categories,
      ),
    enabled: Boolean(slug),
  });
}

function send<T>(method: "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  return api<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
}

export function useContentActions(slug: string) {
  const client = useQueryClient();
  const base = `/api/admin/hotels/${slug}/content`;
  const onSuccess = () => {
    void client.invalidateQueries({ queryKey: key(slug) });
    void client.invalidateQueries({ queryKey: ["admin", "hotel", slug, "activity"] });
  };
  return {
    createCategory: useMutation({
      mutationFn: (input: { name: string; description: string | null }) => post(`${base}/categories`, input),
      onSuccess,
    }),
    updateCategory: useMutation({
      mutationFn: ({ id, ...patch }: { id: string; name?: string; description?: string | null; enabled?: boolean }) =>
        send("PATCH", `${base}/categories/${id}`, patch),
      onSuccess,
    }),
    deleteCategory: useMutation({
      mutationFn: (id: string) => send("DELETE", `${base}/categories/${id}`),
      onSuccess,
    }),
    createItem: useMutation({
      mutationFn: ({ categoryId, input }: { categoryId: string; input: ItemInput }) =>
        post(`${base}/categories/${categoryId}/items`, input),
      onSuccess,
    }),
    updateItem: useMutation({
      mutationFn: ({ id, input }: { id: string; input: Partial<ItemInput> }) =>
        send("PATCH", `${base}/items/${id}`, input),
      onSuccess,
    }),
    deleteItem: useMutation({
      mutationFn: (id: string) => send("DELETE", `${base}/items/${id}`),
      onSuccess,
    }),
    reorder: useMutation({
      mutationFn: (input: { categoryIds?: string[]; itemIds?: string[] }) => post(`${base}/reorder`, input),
      onSuccess,
    }),
  };
}

/** Sends the file itself as the request body; the API checks its bytes. */
export function uploadContentFile(slug: string, file: File): Promise<UploadedFile> {
  return api<UploadedFile>(`/api/admin/hotels/${slug}/content/files`, {
    method: "POST",
    body: file,
    headers: { "content-type": file.type || "application/octet-stream", "x-filename": encodeURIComponent(file.name) },
  });
}

export function previewContent(slug: string, message: string): Promise<PreviewResult> {
  return post<PreviewResult>(`/api/admin/hotels/${slug}/content/preview`, { message });
}
