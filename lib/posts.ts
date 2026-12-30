"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, post } from "./api";
import { API_URL, mediaSrc } from "./config";

/* ── Types (mirror mehmaan-api src/retail/instagram/publish.service.ts) ── */

export type PostStatus = "scheduled" | "publishing" | "published" | "failed" | "cancelled";
export type PostTab = "scheduled" | "published" | "failed";
export type CaptionLang = "en" | "hinglish" | "tanglish";

export interface ShopPost {
  id: string;
  status: PostStatus;
  product: { id: string; code: string; name: string } | null;
  /** Real estate: the listing the post shows. */
  listing?: { id: string; code: string; title: string } | null;
  imageUrl: string;
  caption: string;
  scheduledFor: string;
  publishedAt: string | null;
  permalink: string | null;
  /** Instagram's id once published. */
  mediaId: string | null;
  /** Retries so far after temporary errors. */
  attempts: number;
  lastError: string | null;
  createdAt: string;
  /** A Reel is the photo as a short video with a song from Instagram's music. */
  kind: "photo" | "reel";
  music: PostMusic | null;
  reelSeconds: number | null;
  /** The rendered video, once made. */
  videoUrl: string | null;
}

export interface PostMusic {
  audioId: string;
  title: string;
  artist: string | null;
  durationMs: number;
  coverUrl: string | null;
}

/** A track from Instagram's music for apps. */
export interface MusicTrack extends PostMusic {
  /** A short-lived MP3 link; often missing. */
  previewUrl: string | null;
  /** The track's page on Instagram, for listening when there is no preview. */
  instagramUrl: string | null;
}

/** A Reel's length in seconds; mirrors REEL_SECONDS in the API. */
export const REEL_SECONDS = [7, 15, 30] as const;
export type ReelSeconds = (typeof REEL_SECONDS)[number];

export interface PostSettings {
  hashtags: string[];
  /** The owner's WhatsApp number, digits with country code. */
  alertPhone: string | null;
  alertTemplate: string | null;
  alertTemplateLanguage: string | null;
}

export interface PostList {
  posts: ShopPost[];
  counts: { scheduled: number; published: number; failed: number; failedUnseen: number };
  instagram: { connected: boolean; username: string | null };
  settings: PostSettings;
}

export interface NewPost {
  /** Null: a plain photo post (an offer, new arrivals, a greeting). */
  productId: string | null;
  /** Real estate: the listing the post shows. */
  listingId?: string | null;
  imageFileId: string;
  caption: string;
  /** ISO time; null posts now. */
  scheduledFor: string | null;
  /** With a song the post goes out as a Reel. */
  reel?: { audioId: string; seconds: ReelSeconds } | null;
}

/** Instagram's own limits; mirrors publish-rules.ts in the API. */
export const CAPTION_MAX = 2_200;
export const HASHTAG_MAX = 30;
export const hashtagsOf = (text: string): string[] => text.match(/#[\p{L}\p{N}_]+/gu) ?? [];

export const postKeys = {
  all: (slug: string) => ["posts", slug] as const,
  list: (slug: string, tab: PostTab) => ["posts", slug, "list", tab] as const,
  music: (slug: string, q: string) => ["posts", slug, "music", q] as const,
};

/* ── Queries ────────────────────────────────────────────────────────── */

export function usePosts(slug: string, tab: PostTab, enabled = true) {
  return useQuery({
    enabled: enabled && Boolean(slug),
    queryKey: postKeys.list(slug, tab),
    queryFn: () => api<PostList>(`/api/hotels/${slug}/posts?tab=${tab}`),
    // A post going out "now" changes within seconds; scheduled ones keep moving too.
    refetchInterval: (query) => {
      const data = query.state.data;
      const busy = data?.posts.some(
        (item) => item.status === "publishing" || (item.status === "scheduled" && Date.parse(item.scheduledFor) <= Date.now()),
      );
      return busy ? 4_000 : 60_000;
    },
  });
}

/** Instagram's music for a Reel; trending when `q` is empty. Debounce `q` before passing it. */
export function useMusicSearch(slug: string, q: string, enabled = true) {
  return useQuery({
    enabled: enabled && Boolean(slug),
    queryKey: postKeys.music(slug, q.trim().toLowerCase()),
    queryFn: () =>
      api<{ tracks: MusicTrack[] }>(`/api/hotels/${slug}/posts/music?q=${encodeURIComponent(q.trim())}`),
    staleTime: 10 * 60_000,
    placeholderData: keepPreviousData,
  });
}

/** A song's preview, streamed through our API. */
export const musicPreviewSrc = (slug: string, audioId: string) =>
  `${API_URL}/api/hotels/${slug}/posts/music/${encodeURIComponent(audioId)}/preview`;

export function usePostActions(slug: string) {
  const client = useQueryClient();
  const base = `/api/hotels/${slug}/posts`;
  const refresh = () => client.invalidateQueries({ queryKey: postKeys.all(slug) });

  return {
    create: useMutation({
      mutationFn: (input: NewPost) => post<ShopPost>(base, input),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({
        id,
        ...patch
      }: {
        id: string;
        caption?: string;
        scheduledFor?: string;
        reel?: { audioId: string; seconds: ReelSeconds };
      }) =>
        api<ShopPost>(`${base}/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
      onSuccess: refresh,
    }),
    /** Sets, changes or clears a post's product; a published post is linked at once. */
    setProduct: useMutation({
      mutationFn: ({ id, productId }: { id: string; productId: string | null; previous: string | null }) =>
        api<ShopPost>(`${base}/${id}/product`, { method: "PUT", body: JSON.stringify({ productId }) }),
      onSuccess: (_post, { productId, previous }) => {
        void refresh();
        // The product sheet's "Instagram posts" list, for the old and the new product.
        for (const id of [productId, previous]) {
          if (id) void client.invalidateQueries({ queryKey: ["products", slug, "instagram", id] });
        }
      },
    }),
    cancel: useMutation({
      mutationFn: (id: string) => post<{ ok: boolean }>(`${base}/${id}/cancel`),
      onSuccess: refresh,
    }),
    retry: useMutation({
      mutationFn: (id: string) => post<ShopPost>(`${base}/${id}/retry`),
      onSuccess: refresh,
    }),
    caption: useMutation({
      /** From a product's or a listing's facts, or from an uploaded photo. */
      mutationFn: (
        input: ({ productId: string } | { listingId: string } | { imageFileId: string }) & { lang: CaptionLang | null },
      ) =>
        post<{ caption: string; lang: CaptionLang }>(`${base}/caption`, input),
    }),
    saveSettings: useMutation({
      mutationFn: (settings: PostSettings) =>
        api<PostSettings>(`${base}/settings`, { method: "PUT", body: JSON.stringify(settings) }),
      onSuccess: refresh,
    }),
  };
}

/* ── Photo crop ─────────────────────────────────────────────────────── */

/** Shapes Instagram takes, width ÷ height. 9:16 (a Reel's own shape) is for photos with music. */
export const SHAPES = [
  { key: "tall", label: "9:16", ratio: 9 / 16, reelOnly: true },
  { key: "portrait", label: "4:5", ratio: 4 / 5, reelOnly: false },
  { key: "square", label: "1:1", ratio: 1, reelOnly: false },
  { key: "landscape", label: "1.91:1", ratio: 1.91, reelOnly: false },
] as const;

export type Shape = (typeof SHAPES)[number]["key"];

/** Instagram shows feed photos at most 1080 wide; 1440 is its upper limit. */
const OUTPUT_WIDTH = 1080;

/** The part of the photo to keep, in the photo's own pixels. */
export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A product photo as a bitmap. Fetched as a blob, so the canvas is never
 * tainted by the API's origin (the API allows ours through CORS).
 */
export async function loadPhoto(url: string): Promise<ImageBitmap> {
  const response = await fetch(mediaSrc(url), { mode: "cors" });
  if (!response.ok) throw new Error("This photo couldn't be loaded. Try another one.");
  return createImageBitmap(await response.blob());
}

/** The cropped part as a JPEG Instagram takes. */
export async function cropToJpeg(image: ImageBitmap, area: CropArea): Promise<Blob> {
  const width = Math.min(OUTPUT_WIDTH, Math.round(area.width));
  const height = Math.round((width * area.height) / area.width);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't prepare photos.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, width, height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The photo couldn't be prepared."))),
      "image/jpeg",
      0.9,
    ),
  );
}

export function uploadPostPhoto(slug: string, photo: Blob, forReel = false) {
  return api<{ fileId: string; url: string }>(`/api/hotels/${slug}/posts/photo${forReel ? "?reel=1" : ""}`, {
    method: "POST",
    body: photo,
    headers: { "content-type": "image/jpeg" },
  });
}
