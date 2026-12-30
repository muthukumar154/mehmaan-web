"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, post } from "./api";
import { API_URL } from "./config";
import type { Industry } from "./industry";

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
  /** Real estate: what the customer is looking for (money in paise). */
  requirement: LeadRequirement | null;
  listingCodes: string[];
  callback: { requested: boolean; at: string; count: number; note: string | null } | null;
  /** The team member's user id; null when nobody has it yet. */
  assignedTo: string | null;
  qualifiedAt: string | null;
  lastActivityAt: string;
  createdAt: string;
}

export interface LeadRequirement {
  deal: "sale" | "rent" | null;
  kinds: string[];
  bhk: number[];
  budgetMin: number | null;
  budgetMax: number | null;
  areaSqft: number | null;
  localities: string[];
  near: string | null;
  timeline: "now" | "3_months" | "6_months" | "later" | null;
  loan: "yes" | "no" | null;
  purpose: "self" | "investment" | null;
}

export const LEAD_STATUSES = ["new", "contacted", "booked", "lost"] as const;
/** Real estate ends in a deal or not, with a site visit between. */
export const REALTY_LEAD_STATUSES = ["new", "contacted", "site_visit", "won", "lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number] | (typeof REALTY_LEAD_STATUSES)[number];

export interface Gap {
  id: string;
  question: string;
  occurrences: number;
  status: string;
  conversationId: string | null;
  lastAskedAt: string;
  createdAt: string;
  /** The published answer, or the draft kept when it was taken down or asked again. */
  answer: string | null;
  answeredAt: string | null;
  /** Set when a guest asked again after it was answered. */
  reaskedAt: string | null;
  sourceKey: string | null;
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
  /** One age per child, from the booking form (0 = under 1). */
  childAges: number[];
  specialRequests: string | null;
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

export type KbSourceStatus = "processing" | "active" | "failed" | "superseded" | "removed";

export interface KbSourceFile {
  name: string | null;
  kind: "pdf" | "docx" | "markdown" | null;
  size: number | null;
}

export interface KbSource {
  id: string;
  externalKey: string;
  title: string;
  type: SourceType;
  /** The newest version, whatever its status. */
  version: number;
  active: boolean;
  status: KbSourceStatus;
  failureReason: string | null;
  /** The version guests are answered from meanwhile (null when none is live). */
  liveVersion: number | null;
  chunks: number | null;
  embeddingProvider: string | null;
  /** Set for uploaded documents. */
  file: KbSourceFile | null;
  /** An uploaded document whose text staff have corrected. */
  textEdited?: boolean;
  updatedAt: string;
}

export interface KbSourceDetail extends Omit<KbSource, "chunks" | "embeddingProvider" | "liveVersion"> {
  body: string;
  /** "pending": a document whose text is not extracted yet. */
  bodySource: "stored" | "chunks" | "pending";
}

export interface KbQueued {
  sourceId: string;
  version: number;
  status: "queued" | "reused";
}

export type NoticeState = "scheduled" | "live" | "ended" | "off";

export interface KbNotice {
  id: string;
  title: string;
  body: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  state: NoticeState;
  updatedAt: string;
}

export interface NoticeInput {
  title: string;
  body: string;
  /** YYYY-MM-DD (a whole day in the hotel's timezone) or empty. */
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
}

/** What the upload accepts; the server checks the bytes again. */
export const KB_DOCUMENT_ACCEPT = ".pdf,.docx,.txt,.md,.markdown";
export const KB_DOCUMENT_MAX_BYTES = 20 * 1024 * 1024;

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
  industry?: Industry;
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
    /** Welcome (greeting + media) before the first reply to a new guest. */
    welcomeEnabled?: boolean | null;
  };
  provider: { type: string; showPrices: boolean };
  /** Optional so an older API without the field still renders (treated as off). */
  agent?: { orchestrator: boolean };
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

function send<T>(method: "PATCH" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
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

/** `assigned`: "me", "none" or a user id; omitted means everyone's. */
export function useLeads(slug: string, status: LeadStatus | "all", q: string, assigned?: string) {
  return useQuery({
    queryKey: [...k.leads(slug), status, q, assigned ?? "any"],
    queryFn: () => {
      const params = new URLSearchParams();
      if (status !== "all") params.set("status", status);
      if (q.trim()) params.set("q", q.trim());
      if (assigned) params.set("assigned", assigned);
      return api<{ leads: Lead[]; byStatus: Record<string, number> }>(`/api/hotels/${slug}/leads?${params}`);
    },
    placeholderData: (previous) => previous,
  });
}

export function useUpdateLead(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...change }: { id: string; status?: LeadStatus; assignedTo?: string | null }) =>
      send<{ lead: Lead }>("PATCH", `/api/hotels/${slug}/leads/${id}`, change),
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
    /** Publishes a new version of an answer already given. */
    edit: useMutation({
      mutationFn: ({ id, answer }: { id: string; answer: string }) =>
        send("PATCH", `/api/hotels/${slug}/gaps/${id}/answer`, { answer }),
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
    // Poll while anything is being indexed, so Processing turns Live by itself.
    refetchInterval: (query) =>
      query.state.data?.sources.some((source) => source.status === "processing") ? 3_000 : false,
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
    // A document still processing gets its extracted text when it finishes.
    refetchInterval: (query) => (query.state.data?.status === "processing" ? 3_000 : false),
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
        post<KbQueued>(`/api/hotels/${slug}/kb/sources`, input),
      onSettled: refresh,
    }),
    /** The file is the request body; title, type, key and replace go in the query. */
    upload: useMutation({
      mutationFn: (input: { file: File; title: string; type: SourceType; key?: string; replace?: boolean }) => {
        const query = new URLSearchParams({
          title: input.title,
          type: input.type,
          fileName: input.file.name,
        });
        if (input.key) query.set("key", input.key);
        if (input.replace) query.set("replace", "true");
        return api<KbQueued & { externalKey: string }>(`/api/hotels/${slug}/kb/documents?${query.toString()}`, {
          method: "POST",
          body: input.file,
          headers: { "content-type": documentContentType(input.file) },
        });
      },
      onSettled: refresh,
    }),
    /** Corrects the text read from an uploaded document; the file is kept. */
    editText: useMutation({
      mutationFn: ({ key, ...input }: { key: string; type: SourceType; title: string; body: string }) =>
        send<KbQueued>("PUT", `/api/hotels/${slug}/kb/sources/${encodeURIComponent(key)}/text`, input),
      onSettled: refresh,
    }),
    retry: useMutation({
      mutationFn: (key: string) => post<KbQueued>(`/api/hotels/${slug}/kb/sources/${encodeURIComponent(key)}/retry`),
      onSettled: refresh,
    }),
    retire: useMutation({
      mutationFn: (key: string) =>
        send<{ retiredVersions: number; reopenedGap: string | null }>(
          "DELETE",
          `/api/hotels/${slug}/kb/sources/${encodeURIComponent(key)}`,
        ),
      onSettled: () => {
        refresh();
        // A deleted staff answer reopens its question.
        void client.invalidateQueries({ queryKey: k.gaps(slug) });
      },
    }),
  };
}

/** Browsers often leave .md files untyped; the server sniffs the bytes anyway. */
function documentContentType(file: File): string {
  if (file.type && file.type !== "application/octet-stream") return file.type;
  if (/\.(md|markdown)$/i.test(file.name)) return "text/markdown";
  if (/\.txt$/i.test(file.name)) return "text/plain";
  return "application/octet-stream";
}

/** Downloads a document source's original file with the session cookie. */
export async function downloadSourceFile(slug: string, key: string, fileName: string): Promise<void> {
  const response = await fetch(`${API_URL}/api/hotels/${slug}/kb/sources/${encodeURIComponent(key)}/file`, {
    credentials: "include",
  });
  if (!response.ok) throw new ApiError("The file could not be downloaded.", response.status);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/* ── Notices ────────────────────────────────────────────────────────── */

export function useNotices(slug: string) {
  return useQuery({
    queryKey: ["kb", slug, "notices"],
    queryFn: () => api<{ notices: KbNotice[]; limit: number }>(`/api/hotels/${slug}/kb/notices`),
  });
}

export function useNoticeActions(slug: string) {
  const client = useQueryClient();
  const refresh = () => void client.invalidateQueries({ queryKey: ["kb", slug] });
  const base = `/api/hotels/${slug}/kb/notices`;
  return {
    create: useMutation({
      mutationFn: (input: NoticeInput) => post<{ notice: KbNotice }>(base, input),
      onSettled: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, ...input }: NoticeInput & { id: string }) =>
        send<{ notice: KbNotice }>("PATCH", `${base}/${id}`, input),
      onSettled: refresh,
    }),
    end: useMutation({
      mutationFn: (id: string) => post<{ notice: KbNotice }>(`${base}/${id}/end`),
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => send<{ deleted: boolean }>("DELETE", `${base}/${id}`),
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

/** The welcome message's photo, MP4 video or PDF. */
export interface WelcomeMedia {
  kind: "image" | "video" | "pdf";
  name: string;
  url: string;
}

export function useWelcomeMedia(slug: string) {
  return useQuery({
    queryKey: ["welcome-media", slug],
    queryFn: () => api<{ media: WelcomeMedia | null; buttons?: string[] }>(`/api/hotels/${slug}/welcome-media`),
  });
}

export function useWelcomeMediaActions(slug: string) {
  const client = useQueryClient();
  // Keeps the button preview; only the media changed.
  const onSuccess = (response: { media: WelcomeMedia | null }) =>
    client.setQueryData(["welcome-media", slug], (old: { buttons?: string[] } | undefined) => ({
      ...old,
      media: response.media,
    }));
  return {
    upload: useMutation({
      // The file itself is the body; the API checks its bytes.
      mutationFn: (file: File) =>
        api<{ media: WelcomeMedia | null }>(`/api/hotels/${slug}/welcome-media`, {
          method: "POST",
          body: file,
          headers: {
            "content-type": file.type || "application/octet-stream",
            "x-filename": encodeURIComponent(file.name),
          },
        }),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: () => send<{ media: WelcomeMedia | null }>("DELETE", `/api/hotels/${slug}/welcome-media`),
      onSuccess,
    }),
  };
}

export function useChannels(slug: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: k.channels(slug),
    queryFn: () => api<ChannelStatus>(`/api/hotels/${slug}/channels`),
  });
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
        industry: Industry;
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
