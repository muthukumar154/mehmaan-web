"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, post } from "./api";

/* ── Types (mirror mehmaan-api /reservations) ───────────────────────── */

export const RESERVATION_STATUSES = [
  "requested",
  "confirmed",
  "rejected",
  "expired",
  "cancelled_guest",
  "cancelled_hotel",
  "no_show",
  "completed",
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export type ReservationAction = "accept" | "reject" | "cancel" | "no-show" | "complete";

export interface ReservationRoom {
  roomTypeId: string;
  roomTypeName: string;
  ratePlanName: string;
  mealPlan: string;
  adults: number;
  children: number;
  childAges: number[];
  /** Paise. */
  subtotal: number;
  tax: number;
  total: number;
}

export interface Reservation {
  id: string;
  code: string;
  status: ReservationStatus;
  source: string;
  checkIn: string;
  checkOut: string;
  guest: { name: string; phone: string; email: string | null };
  specialRequests: string | null;
  rooms: ReservationRoom[];
  /** Paise. */
  subtotal: number;
  tax: number;
  total: number;
  currency: string;
  checkInTime: string;
  checkOutTime: string;
  cancellation: {
    nonRefundable: boolean;
    tiers: Array<{ daysBefore: number; chargeType: "percent" | "nights"; value: number }>;
  };
  holdExpiresAt: string;
  conversationId: string | null;
  inquiryId: string | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface ReservationEvent {
  fromStatus: ReservationStatus | null;
  toStatus: ReservationStatus;
  actorType: "system" | "guest" | "staff";
  note: string | null;
  at: string;
}

/** Whether the guest got a message about the decision. */
export type GuestNotice = "sent" | "window_closed" | "no_chat" | "none";

const keys = {
  all: (slug: string) => ["reservations", slug] as const,
  one: (slug: string, id: string) => ["reservations", slug, "one", id] as const,
};
export const reservationKeys = keys;

/* ── Queries ────────────────────────────────────────────────────────── */

export function useReservations(slug: string, status: ReservationStatus | "all") {
  return useQuery({
    queryKey: [...keys.all(slug), "list", status],
    queryFn: () => {
      const params = new URLSearchParams();
      if (status !== "all") params.set("status", status);
      return api<{ reservations: Reservation[]; byStatus: Record<string, number> }>(
        `/api/hotels/${slug}/reservations?${params}`,
      );
    },
    placeholderData: (previous) => previous,
    // Requests expire on their own; keep the list current without a reload.
    refetchInterval: 60_000,
  });
}

export function useReservation(slug: string, id: string | null) {
  return useQuery({
    queryKey: keys.one(slug, id ?? ""),
    queryFn: () =>
      api<{ reservation: Reservation; events: ReservationEvent[] }>(
        `/api/hotels/${slug}/reservations/${id}`,
      ),
    enabled: Boolean(id),
  });
}

export function useDecideReservation(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, note }: { id: string; action: ReservationAction; note?: string }) =>
      post<{ reservation: Reservation; guestNotice: GuestNotice }>(
        `/api/hotels/${slug}/reservations/${id}/${action}`,
        note?.trim() ? { note: note.trim() } : {},
      ),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: keys.all(slug) });
      void client.invalidateQueries({ queryKey: ["inquiries", slug] });
      void client.invalidateQueries({ queryKey: ["overview", slug] });
    },
  });
}

/* ── Formatting ─────────────────────────────────────────────────────── */

/** Paise → "₹7,875" or "₹21,577.50". */
export function money(paise: number, currency = "INR"): string {
  const value = paise / 100;
  const amount = value.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return currency === "INR" ? `₹${amount}` : `${currency} ${amount}`;
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.round(
    (Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86_400_000,
  );
}

export function dayLabel(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

/** "in 3 h 20 min", "in 12 min", or null once passed. */
export function timeLeft(iso: string, now = Date.now()): string | null {
  const ms = Date.parse(iso) - now;
  if (ms <= 0) return null;
  const minutes = Math.ceil(ms / 60_000);
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `in ${hours} h ${rest} min` : `in ${hours} h`;
}
