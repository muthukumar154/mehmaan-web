"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, post } from "./api";
import type { HotelSettings } from "./workspace";

/**
 * Platform admin console: per-hotel configuration. Every route here is
 * `platform:manage` on the API; hotel owners get 403.
 */

export type AgentId = "info" | "booking" | "escalation" | "smalltalk";

export interface SpecialistConfig {
  enabled: boolean;
  locked: boolean;
  instructions: string | null;
  maxTokens: number;
}

export interface AgentConfig {
  orchestrator: boolean;
  maxModelCalls: number;
  confidenceFloor: number;
  /** Check knowledge answers against the hotel material (one extra model call). */
  verifyAnswers: boolean;
  specialists: Record<AgentId, SpecialistConfig>;
}

export type SecretKey =
  | "whatsapp.token"
  | "whatsapp.businessAccountId"
  | "instagram.token"
  | "djubo.apiKey"
  | "djubo.hotelId"
  | "djubo.taHotelId";

export interface SecretStatus {
  key: SecretKey;
  sensitive: boolean;
  configured: boolean;
  preview: string | null;
  unreadable: boolean;
  updatedAt: string | null;
}

export interface HotelConfig {
  hotel: HotelSettings;
  agent: AgentConfig;
  booking: { type: string; defaultRoomId: string | null; showPrices: boolean; djuboAvailable: boolean };
  channels: {
    whatsappEnabled: boolean;
    whatsappPhoneNumberId: string | null;
    whatsappDisplayName: string | null;
    instagramEnabled: boolean;
    instagramAccountId: string | null;
    instagramUsername: string | null;
    webhooks: { whatsapp: string; instagram: string };
  };
  secrets: SecretStatus[];
  encryptionConfigured: boolean;
}

export interface ActivityEntry {
  id: string;
  action: string;
  actor: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface AgentPatch {
  orchestrator?: boolean;
  maxModelCalls?: number;
  confidenceFloor?: number;
  verifyAnswers?: boolean;
  specialists?: Partial<
    Record<AgentId, { enabled?: boolean; instructions?: string | null; maxTokens?: number | null }>
  >;
}

const keys = {
  config: (slug: string) => ["admin", "hotel", slug, "config"] as const,
  activity: (slug: string) => ["admin", "hotel", slug, "activity"] as const,
};

function send<T>(method: "PATCH" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  return api<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
}

export function useHotelConfig(slug: string) {
  return useQuery({
    queryKey: keys.config(slug),
    queryFn: () => api<HotelConfig>(`/api/admin/hotels/${slug}/config`),
    enabled: Boolean(slug),
  });
}

export function useHotelActivity(slug: string) {
  return useQuery({
    queryKey: keys.activity(slug),
    queryFn: () =>
      api<{ entries: ActivityEntry[] }>(`/api/admin/hotels/${slug}/activity`).then((response) => response.entries),
    enabled: Boolean(slug),
  });
}

export function useConfigActions(slug: string) {
  const client = useQueryClient();
  const base = `/api/admin/hotels/${slug}`;
  // Every write returns the fresh config; activity and the hotel list follow.
  const onSuccess = (config: HotelConfig) => {
    client.setQueryData(keys.config(slug), config);
    void client.invalidateQueries({ queryKey: keys.activity(slug) });
    void client.invalidateQueries({ queryKey: ["admin", "overview"] });
  };
  return {
    agent: useMutation({ mutationFn: (patch: AgentPatch) => send<HotelConfig>("PATCH", `${base}/agent`, patch), onSuccess }),
    booking: useMutation({
      mutationFn: (patch: Partial<{ type: string; defaultRoomId: string | null; showPrices: boolean }>) =>
        send<HotelConfig>("PATCH", `${base}/booking`, patch),
      onSuccess,
    }),
    channels: useMutation({
      mutationFn: (patch: Partial<Omit<HotelConfig["channels"], "webhooks">>) =>
        send<HotelConfig>("PATCH", `${base}/channels`, patch),
      onSuccess,
    }),
    setSecret: useMutation({
      mutationFn: ({ key, value }: { key: SecretKey; value: string }) =>
        send<HotelConfig>("PUT", `${base}/secrets/${key}`, { value }),
      onSuccess,
    }),
    clearSecret: useMutation({
      mutationFn: (key: SecretKey) => send<HotelConfig>("DELETE", `${base}/secrets/${key}`),
      onSuccess,
    }),
    // The address changes, so the result is cached under the new slug.
    slug: useMutation({
      mutationFn: (slug: string) => send<HotelConfig>("PATCH", `${base}/slug`, { slug }),
      onSuccess: (config: HotelConfig) => {
        client.setQueryData(keys.config(config.hotel.slug), config);
        void client.invalidateQueries({ queryKey: ["admin"] });
        void client.invalidateQueries({ queryKey: ["me"] });
      },
    }),
    status: useMutation({
      mutationFn: (status: "active" | "paused") => send<HotelConfig>("PATCH", `${base}/status`, { status }),
      onSuccess: (config: HotelConfig) => {
        onSuccess(config);
        void client.invalidateQueries({ queryKey: ["me"] });
      },
    }),
  };
}

/**
 * Reveals one credential. Deliberately not a query: the plaintext never enters
 * the React Query cache and is dropped by the caller after a few seconds.
 */
export async function revealSecret(slug: string, key: SecretKey, password: string): Promise<string> {
  const response = await post<{ value: string }>(`/api/admin/hotels/${slug}/secrets/${key}/reveal`, { password });
  return response.value;
}

// ── Meta connection (WhatsApp / Instagram) ───────────────────────────────

export type MetaChannel = "whatsapp" | "instagram";

export interface ConnectionCheck {
  key: string;
  label: string;
  status: "ok" | "warn" | "fail" | "skip";
  detail: string;
  /** Webhook check: the callback URL Meta has registered. */
  value?: string | null;
  /** Webhook check: the events the app webhook is subscribed to. */
  fields?: string[];
}

export interface ChannelConnection {
  channel: MetaChannel;
  ok: boolean;
  checks: ConnectionCheck[];
  account: { id: string; name: string | null; detail: string | null } | null;
  choices?: Array<{ id: string; username: string | null }>;
}

export function useChannelConnection(slug: string, channel: MetaChannel, enabled: boolean) {
  return useQuery({
    queryKey: ["admin", "hotel", slug, "connection", channel],
    queryFn: () => api<ChannelConnection>(`/api/admin/hotels/${slug}/channels/${channel}/status`),
    enabled: Boolean(slug) && enabled,
    retry: false,
    staleTime: 60_000,
  });
}

/** Events an app webhook can be subscribed to from the dashboard. */
/** A Meta webhook field name, such as "messages" or "messaging_postbacks". */
export type WebhookField = string;

export function useMetaConnect(slug: string, channel: MetaChannel) {
  const client = useQueryClient();
  const base = `/api/admin/hotels/${slug}/channels/${channel}`;
  const refresh = () => {
    void client.invalidateQueries({ queryKey: keys.config(slug) });
    void client.invalidateQueries({ queryKey: keys.activity(slug) });
  };
  return {
    connect: useMutation({
      mutationFn: (input: Record<string, string | null>) => post<ChannelConnection>(`${base}/connect`, input),
      onSuccess: (connection) => {
        if (!connection.choices) {
          client.setQueryData(["admin", "hotel", slug, "connection", channel], connection);
          refresh();
        }
      },
    }),
    webhook: useMutation({
      mutationFn: ({ callbackUrl, fields }: { callbackUrl: string | null; fields?: WebhookField[] }) =>
        post<ConnectionCheck>(`${base}/webhook`, { callbackUrl, ...(fields ? { fields } : {}) }),
      onSuccess: () => {
        void client.invalidateQueries({ queryKey: ["admin", "hotel", slug, "connection", channel] });
        refresh();
      },
    }),
  };
}

// ── Djubo test ───────────────────────────────────────────────────────────

export interface DjuboTestResult {
  ok: boolean;
  status: number;
  errors: string[];
  rates: number;
  ms: number;
  rooms: Array<{
    room: string;
    ratePlan: string | null;
    nightlyRate: number;
    totalPrice: number | null;
    currency: string;
    photos: number;
    photo: string | null;
  }>;
}

export function testDjubo(
  slug: string,
  input: { checkIn: string; checkOut: string; adults: number; children: number; rooms: number },
): Promise<DjuboTestResult> {
  return post<DjuboTestResult>(`/api/admin/hotels/${slug}/booking/djubo/test`, input);
}
