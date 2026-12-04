"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, post } from "./api";

/* ── Types (mirror mehmaan-api responses) ───────────────────────────── */

export interface Lead {
  id: string;
  conversationId: string | null;
  name: string | null;
  phone: string | null;
  username: string | null;
  email: string | null;
  source: string;
  status: LeadStatus;
  intent: string | null;
  lastActivityAt: string;
  createdAt: string;
}
export const LEAD_STATUSES = ["new", "contacted", "booked", "lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export interface Gap {
  id: string;
  question: string;
  occurrences: number;
  status: string;
  conversationId: string | null;
  lastAskedAt: string;
  createdAt: string;
}

export const INQUIRY_STATUSES = ["collecting", "waiting_user", "quoted", "won", "lost"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

/** Statuses staff may set by hand; the rest belong to the conversation. */
export const INQUIRY_STAFF_STATUSES = ["quoted", "won", "lost"] as const;

export interface InquiryStay {
  checkIn: string | null;
  checkOut: string | null;
  adults: number | null;
  children: number | null;
  rooms: number | null;
}

export interface Inquiry {
  id: string;
  conversationId: string | null;
  leadId: string;
  status: InquiryStatus;
  stay: InquiryStay;
  room: { name: string | null; nightlyRate: number | null; currency: string | null } | null;
  guest: { name: string | null; phone: string | null; email: string | null };
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Overview {
  conversations: {
    total: number;
    waitingHuman: number;
    activeToday: number;
    byChannel: Record<string, number>;
  };
  leads: { total: number; byStatus: Record<string, number> };
  inquiries: { open: number; byStatus: Record<string, number> };
  gaps: { open: number };
  recentGaps: Gap[];
  recentLeads: Lead[];
  knowledge: { version: number; lastIngestedAt: string | null };
}

export const SOURCE_TYPES = [
  "profile",
  "rooms",
  "dining",
  "policies",
  "amenities",
  "location",
  "faq",
  "staff_answer",
  "other",
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export interface KbSource {
  id: string;
  externalKey: string;
  title: string;
  type: SourceType;
  version: number;
  active: boolean;
  chunks: number | null;
  embeddingProvider: string | null;
  updatedAt: string;
}

export interface KbSourceDetail extends Omit<KbSource, "chunks" | "embeddingProvider"> {
  body: string;
  bodySource: "stored" | "chunks";
}

export interface KbSearchResult {
  query: string;
  provider: string;
  degraded: boolean;
  chunks: Array<{ id: string; content: string; sourceTitle: string; sourceType: string; score: number }>;
}

export interface HotelSettings {
  id: string;
  slug: string;
  name: string;
  timezone: string;
  status: string;
  address: Record<string, string | null> | null;
  contact: { phone: string | null; whatsapp: string | null; email: string | null; website: string | null } | null;
  persona: {
    agentName: string;
    tone: string;
    greeting: string | null;
    signOff: string | null;
    defaultLocale: string;
    useEmoji: boolean;
  };
  provider: { type: string; showPrices: boolean };
  channel: {
    whatsappEnabled: boolean;
    whatsappDisplayName: string | null;
    instagramEnabled: boolean;
    instagramUsername: string | null;
  };
  kbVersion: number;
  lastIngestedAt: string | null;
  createdAt: string;
}

export interface ChannelStatus {
  whatsapp: { enabled: boolean; displayName: string | null; phoneNumberId: string | null; credentials: boolean };
  instagram: {
    enabled: boolean;
    username: string | null;
    credentials: boolean;
    expiresAt: string | null;
    neverExpires: boolean;
  };
}

export interface Member {
  id: string;
  userId: string;
  role: string;
  email: string | null;
  name: string | null;
  createdAt: string;
}

export interface AdminHotel extends HotelSettings {
  conversations: number;
  members: number;
}

export interface DemoRequest {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  hotelName: string;
  city: string | null;
  rooms: number | null;
  message: string | null;
  status: string;
  createdAt: string;
}

export interface Job {
  id: string;
  type: string;
  status: string;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

/* ── Helpers ────────────────────────────────────────────────────────── */

function send<T>(method: "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  return api<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
}

const k = {
  overview: (slug: string) => ["overview", slug] as const,
  leads: (slug: string) => ["leads", slug] as const,
  inquiries: (slug: string) => ["inquiries", slug] as const,
  gaps: (slug: string) => ["gaps", slug] as const,
  sources: (slug: string) => ["kb", slug, "sources"] as const,
  source: (slug: string, key: string) => ["kb", slug, "source", key] as const,
  hotel: (slug: string) => ["hotel", slug] as const,
  channels: (slug: string) => ["channels", slug] as const,
  members: (slug: string) => ["members", slug] as const,
  admin: ["admin"] as const,
};

/* ── Overview ───────────────────────────────────────────────────────── */

export function useOverview(slug: string) {
  return useQuery({
    queryKey: k.overview(slug),
    queryFn: () => api<Overview>(`/api/hotels/${slug}/overview`),
    enabled: Boolean(slug),
  });
}

/* ── Leads ──────────────────────────────────────────────────────────── */

export function useLeads(slug: string, status: LeadStatus | "all", q: string) {
  return useQuery({
    queryKey: [...k.leads(slug), status, q],
    queryFn: () => {
      const params = new URLSearchParams();
      if (status !== "all") params.set("status", status);
      if (q.trim()) params.set("q", q.trim());
      return api<{ leads: Lead[]; byStatus: Record<string, number> }>(`/api/hotels/${slug}/leads?${params}`);
    },
    placeholderData: (previous) => previous,
  });
}

export function useUpdateLead(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: LeadStatus }) =>
      send<{ lead: Lead }>("PATCH", `/api/hotels/${slug}/leads/${id}`, { status }),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: k.leads(slug) });
      void client.invalidateQueries({ queryKey: k.overview(slug) });
    },
  });
}

/* ── Enquiries ──────────────────────────────────────────────────────── */

export function useInquiries(slug: string, status: InquiryStatus | "all") {
  return useQuery({
    queryKey: [...k.inquiries(slug), status],
    queryFn: () => {
      const params = new URLSearchParams();
      if (status !== "all") params.set("status", status);
      return api<{ inquiries: Inquiry[]; byStatus: Record<string, number> }>(
        `/api/hotels/${slug}/inquiries?${params}`,
      );
    },
    placeholderData: (previous) => previous,
  });
}

export function useUpdateInquiry(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: (typeof INQUIRY_STAFF_STATUSES)[number];
    }) => send<{ inquiry: Inquiry }>("PATCH", `/api/hotels/${slug}/inquiries/${id}`, { status }),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: k.inquiries(slug) });
      void client.invalidateQueries({ queryKey: k.overview(slug) });
    },
  });
}

/* ── Knowledge gaps ─────────────────────────────────────────────────── */

export function useGaps(slug: string, status: "open" | "answered" | "dismissed") {
  return useQuery({
    queryKey: [...k.gaps(slug), status],
    queryFn: () => api<{ gaps: Gap[] }>(`/api/hotels/${slug}/gaps?status=${status}`),
  });
}

export function useGapActions(slug: string) {
  const client = useQueryClient();
  const refresh = () => {
    void client.invalidateQueries({ queryKey: k.gaps(slug) });
    void client.invalidateQueries({ queryKey: k.overview(slug) });
    void client.invalidateQueries({ queryKey: k.sources(slug) });
  };
  return {
    answer: useMutation({
      mutationFn: ({ id, answer }: { id: string; answer: string }) =>
        post(`/api/hotels/${slug}/gaps/${id}/answer`, { answer }),
      onSettled: refresh,
    }),
    dismiss: useMutation({
      mutationFn: (id: string) => post(`/api/hotels/${slug}/gaps/${id}/dismiss`),
      onSettled: refresh,
    }),
  };
}

/* ── Knowledge base ─────────────────────────────────────────────────── */

export function useSources(slug: string) {
  return useQuery({
    queryKey: k.sources(slug),
    queryFn: () => api<{ sources: KbSource[]; totalVersions: number }>(`/api/hotels/${slug}/kb/sources`),
  });
}

export function useSource(slug: string, key: string | null) {
  return useQuery({
    queryKey: k.source(slug, key ?? "none"),
    queryFn: () =>
      api<{ source: KbSourceDetail }>(`/api/hotels/${slug}/kb/sources/${encodeURIComponent(key ?? "")}`).then(
        (response) => response.source,
      ),
    enabled: Boolean(key),
  });
}

export function useSourceActions(slug: string) {
  const client = useQueryClient();
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ["kb", slug] });
    void client.invalidateQueries({ queryKey: k.overview(slug) });
  };
  return {
    save: useMutation({
      mutationFn: (input: { type: SourceType; externalKey: string; title: string; body: string }) =>
        post<{ sourceId: string; version: number; chunks: number; reused: boolean }>(
          `/api/hotels/${slug}/kb/sources`,
          input,
        ),
      onSettled: refresh,
    }),
    retire: useMutation({
      mutationFn: (key: string) =>
        send<{ retiredVersions: number }>("DELETE", `/api/hotels/${slug}/kb/sources/${encodeURIComponent(key)}`),
      onSettled: refresh,
    }),
  };
}

export function useKbSearch(slug: string, q: string) {
  return useQuery({
    queryKey: ["kb", slug, "search", q],
    queryFn: () => api<KbSearchResult>(`/api/hotels/${slug}/kb/search?q=${encodeURIComponent(q)}&limit=5`),
    enabled: q.trim().length >= 2,
  });
}

/* ── Settings ───────────────────────────────────────────────────────── */

export function useHotelSettings(slug: string) {
  return useQuery({
    queryKey: k.hotel(slug),
    queryFn: () => api<{ hotel: HotelSettings }>(`/api/hotels/${slug}`).then((response) => response.hotel),
  });
}

export function useSaveSettings(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: Record<string, unknown>) =>
      send<{ hotel: HotelSettings }>("PATCH", `/api/hotels/${slug}`, patch),
    onSuccess: (response) => {
      client.setQueryData(k.hotel(slug), response.hotel);
      void client.invalidateQueries({ queryKey: ["me"] });
    },
  });
}

export function useChannels(slug: string) {
  return useQuery({ queryKey: k.channels(slug), queryFn: () => api<ChannelStatus>(`/api/hotels/${slug}/channels`) });
}

export function useMembers(slug: string) {
  return useQuery({
    queryKey: k.members(slug),
    queryFn: () => api<{ members: Member[] }>(`/api/hotels/${slug}/members`).then((response) => response.members),
  });
}

export function useMemberActions(slug: string) {
  const client = useQueryClient();
  const refresh = () => void client.invalidateQueries({ queryKey: k.members(slug) });
  return {
    add: useMutation({
      mutationFn: (input: { email: string; name?: string; password?: string; role: "owner" | "staff" }) =>
        post<{ createdAccount: boolean }>(`/api/hotels/${slug}/members`, input),
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => send("DELETE", `/api/hotels/${slug}/members/${id}`),
      onSettled: refresh,
    }),
  };
}

/* ── Platform admin ─────────────────────────────────────────────────── */

export function useAdminOverview() {
  return useQuery({
    queryKey: [...k.admin, "overview"],
    queryFn: () =>
      api<{
        totals: { hotels: number; activeHotels: number; users: number; conversations: number; newDemoRequests: number };
        hotels: AdminHotel[];
      }>("/api/admin/overview"),
  });
}

export function useDemoRequests() {
  return useQuery({
    queryKey: [...k.admin, "demo"],
    queryFn: () => api<{ requests: DemoRequest[] }>("/api/admin/demo-requests").then((response) => response.requests),
  });
}

export function useJobs(status: string) {
  return useQuery({
    queryKey: [...k.admin, "jobs", status],
    queryFn: () => {
      const params = new URLSearchParams({ take: "25" });
      if (status !== "all") params.set("status", status);
      return api<{ jobs: Job[]; total: number }>(`/api/jobs?${params}`);
    },
  });
}

export function useJobStats() {
  return useQuery({
    queryKey: [...k.admin, "jobstats"],
    queryFn: () => api<Record<string, unknown>>("/api/jobs/stats"),
  });
}

export function useHealth() {
  return useQuery({
    queryKey: [...k.admin, "health"],
    queryFn: () =>
      api<{
        status: string;
        environment: string;
        uptimeSeconds: number;
        dependencies: Record<string, { status: string; latencyMs?: number }>;
        [key: string]: unknown;
      }>("/api/health"),
    refetchInterval: 30_000,
  });
}

export function useAdminActions() {
  const client = useQueryClient();
  const refresh = () => {
    void client.invalidateQueries({ queryKey: k.admin });
    void client.invalidateQueries({ queryKey: ["me"] });
  };
  return {
    createHotel: useMutation({
      mutationFn: (input: {
        name: string;
        slug: string;
        timezone?: string;
        city?: string;
        owner: { email: string; name?: string; password?: string };
      }) => post<{ createdAccount: boolean }>("/api/admin/hotels", input),
      onSettled: refresh,
    }),
    setDemoStatus: useMutation({
      mutationFn: ({ id, status }: { id: string; status: string }) =>
        send("PATCH", `/api/admin/demo-requests/${id}`, { status }),
      onSettled: refresh,
    }),
    retryJob: useMutation({
      mutationFn: (id: string) => post(`/api/jobs/${id}/retry`),
      onSettled: refresh,
    }),
  };
}
