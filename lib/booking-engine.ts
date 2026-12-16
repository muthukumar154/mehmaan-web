"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";

/**
 * Direct booking engine setup (provider "direct"): room types, rate plans,
 * the price & availability calendar and booking settings. Shared by the
 * platform admin console and the hotel owner's "Rooms & rates" page.
 *
 * Every amount from the API is integer paise; the UI edits rupees.
 */

export type MealPlan = "EP" | "CP" | "MAP" | "AP";

export const MEAL_PLANS: Array<{ value: MealPlan; label: string }> = [
  { value: "EP", label: "Room only (EP)" },
  { value: "CP", label: "With breakfast (CP)" },
  { value: "MAP", label: "Breakfast + one meal (MAP)" },
  { value: "AP", label: "All meals (AP)" },
];

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface RoomPhoto {
  fileId: string;
  url: string;
}

export interface RoomTypeView {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  photos: RoomPhoto[];
  baseOccupancy: number;
  maxAdults: number;
  maxChildren: number;
  maxOccupancy: number;
  totalUnits: number;
  bedType: string | null;
  sizeSqft: number | null;
  amenities: string[];
  active: boolean;
  sortOrder: number;
}

export interface CancellationTier {
  daysBefore: number;
  chargeType: "percent" | "nights";
  value: number;
}

export interface Cancellation {
  nonRefundable: boolean;
  tiers: CancellationTier[];
}

export interface RatePlanView {
  id: string;
  roomTypeId: string;
  name: string;
  mealPlan: MealPlan;
  basePrice: number;
  weekendPrice: number | null;
  weekendDays: number[];
  extraAdultPrice: number;
  childPrice: number;
  cancellation: Cancellation;
  active: boolean;
  sortOrder: number;
}

export interface BookingPolicy {
  enabled: boolean;
  holdHours: number;
  checkInTime: string;
  checkOutTime: string;
  child: { freeUnderAge: number; childMaxAge: number };
  gstin: string | null;
  legalName: string | null;
  maxRoomsPerBooking: number;
  maxNights: number;
  bookingWindowDays: number;
}

export interface BookingEngineView {
  provider: string;
  today: string;
  policy: BookingPolicy;
  roomTypes: RoomTypeView[];
  ratePlans: RatePlanView[];
  limits: { roomTypes: number; ratePlansPerRoomType: number; photos: number; calendarNights: number; bulkNights: number };
}

export interface CalendarView {
  from: string;
  to: string;
  today: string;
  dates: string[];
  roomTypes: Array<{
    id: string;
    name: string;
    active: boolean;
    totalUnits: number;
    days: Array<{ date: string; total: number; held: number; booked: number; blocked: number; available: number }>;
  }>;
  ratePlans: Array<{
    id: string;
    roomTypeId: string;
    name: string;
    mealPlan: MealPlan;
    active: boolean;
    days: Array<{
      date: string;
      price: number;
      overridden: boolean;
      extraAdultPrice: number;
      childPrice: number;
      closed: boolean;
    }>;
  }>;
}

export type RoomTypeInput = Omit<RoomTypeView, "id" | "slug" | "photos" | "sortOrder"> & { photoFileIds: string[] };
export type RatePlanInput = Omit<RatePlanView, "id" | "sortOrder">;

export interface RateEdit {
  ratePlanIds: string[];
  from: string;
  to: string;
  weekdays?: number[];
  price?: number | null;
  extraAdultPrice?: number | null;
  childPrice?: number | null;
  closed?: boolean;
}

export interface InventoryEdit {
  roomTypeId: string;
  from: string;
  to: string;
  weekdays?: number[];
  blocked: number;
}

// ── Money ────────────────────────────────────────────────────────────────

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** "₹4,500" from paise. */
export function formatPaise(paise: number): string {
  return inr.format(paise / 100);
}

/** Rupees typed by a person → paise; null for an empty or invalid entry. */
export function rupeesToPaise(value: string): number | null {
  const cleaned = value.replace(/[,\s₹]/g, "");
  if (!cleaned) return null;
  const rupees = Number(cleaned);
  if (!Number.isFinite(rupees) || rupees < 0) return null;
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number | null | undefined): string {
  return paise == null ? "" : String(paise / 100);
}

// ── Dates ────────────────────────────────────────────────────────────────

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const dayLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const weekdayLabel = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" });

export function shortDate(date: string): string {
  return dayLabel.format(new Date(`${date}T00:00:00Z`));
}

export function shortWeekday(date: string): string {
  return weekdayLabel.format(new Date(`${date}T00:00:00Z`));
}

export function isWeekend(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

// ── Queries ──────────────────────────────────────────────────────────────

const keys = {
  engine: (slug: string) => ["booking-engine", slug] as const,
  calendar: (slug: string, from: string, to: string) => ["booking-engine", slug, "calendar", from, to] as const,
};

function send<T>(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  return api<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
}

export function useBookingEngine(slug: string) {
  return useQuery({
    queryKey: keys.engine(slug),
    queryFn: () => api<BookingEngineView>(`/api/hotels/${slug}/booking-engine`),
    enabled: Boolean(slug),
  });
}

export function useBookingCalendar(slug: string, from: string, to: string) {
  return useQuery({
    queryKey: keys.calendar(slug, from, to),
    queryFn: () => api<CalendarView>(`/api/hotels/${slug}/booking-engine/calendar?from=${from}&to=${to}`),
    enabled: Boolean(slug && from && to),
    placeholderData: keepPreviousData,
  });
}

export function useBookingEngineActions(slug: string) {
  const client = useQueryClient();
  const base = `/api/hotels/${slug}/booking-engine`;
  // Setup writes return the fresh view; prices and availability show in the calendar.
  const onView = (view: BookingEngineView) => {
    client.setQueryData(keys.engine(slug), view);
    void client.invalidateQueries({ queryKey: [...keys.engine(slug), "calendar"] });
  };
  const onCalendar = () => void client.invalidateQueries({ queryKey: [...keys.engine(slug), "calendar"] });

  return {
    createRoomType: useMutation({
      mutationFn: (input: RoomTypeInput) => send<BookingEngineView>("POST", `${base}/room-types`, input),
      onSuccess: onView,
    }),
    updateRoomType: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: Partial<RoomTypeInput> }) =>
        send<BookingEngineView>("PATCH", `${base}/room-types/${id}`, patch),
      onSuccess: onView,
    }),
    deleteRoomType: useMutation({
      mutationFn: (id: string) => send<BookingEngineView>("DELETE", `${base}/room-types/${id}`),
      onSuccess: onView,
    }),
    reorderRoomTypes: useMutation({
      mutationFn: (ids: string[]) => send<BookingEngineView>("POST", `${base}/room-types/reorder`, { ids }),
      onSuccess: onView,
    }),
    createRatePlan: useMutation({
      mutationFn: (input: RatePlanInput) => send<BookingEngineView>("POST", `${base}/rate-plans`, input),
      onSuccess: onView,
    }),
    updateRatePlan: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: Partial<RatePlanInput> }) =>
        send<BookingEngineView>("PATCH", `${base}/rate-plans/${id}`, patch),
      onSuccess: onView,
    }),
    deleteRatePlan: useMutation({
      mutationFn: (id: string) => send<BookingEngineView>("DELETE", `${base}/rate-plans/${id}`),
      onSuccess: onView,
    }),
    editRates: useMutation({
      mutationFn: (edit: RateEdit) => send<{ nights: number; ratePlans: number }>("PATCH", `${base}/calendar/rates`, edit),
      onSuccess: onCalendar,
    }),
    editInventory: useMutation({
      mutationFn: (edit: InventoryEdit) =>
        send<{ nights: number; updated: number; skipped: string[] }>("PATCH", `${base}/calendar/inventory`, edit),
      onSuccess: onCalendar,
    }),
    updatePolicy: useMutation({
      mutationFn: (patch: Partial<BookingPolicy>) => send<BookingPolicy>("PATCH", `${base}/policy`, patch),
      onSuccess: (policy) => {
        client.setQueryData<BookingEngineView>(keys.engine(slug), (view) => (view ? { ...view, policy } : view));
      },
    }),
  };
}

export function uploadRoomPhoto(slug: string, file: File): Promise<RoomPhoto> {
  return api<RoomPhoto>(`/api/hotels/${slug}/booking-engine/photos`, {
    method: "POST",
    body: file,
    headers: { "content-type": file.type || "application/octet-stream", "x-filename": encodeURIComponent(file.name) },
  });
}
