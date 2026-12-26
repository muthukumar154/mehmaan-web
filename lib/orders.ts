"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, post } from "./api";

/* ── Types (mirror mehmaan-api src/retail/orders) ──────────────────────
   Money is in paise. */

export type OrderStatus = "requested" | "confirmed" | "rejected" | "expired" | "cancelled" | "completed";
export type OrderTab = "requested" | "confirmed" | "done";
export type OrderAction = "confirm" | "reject" | "cancel" | "complete";

export interface OrderItem {
  productId: string;
  code: string;
  name: string;
  colour: string;
  size: string;
  quantity: number;
  /** Paise, each. */
  unitPrice: number;
  /** What the shop kept; null until confirmed. */
  confirmedQuantity: number | null;
}

export interface Order {
  id: string;
  code: string;
  status: OrderStatus;
  channel: string;
  conversationId: string | null;
  customer: { name: string | null; phone: string | null; address: string | null; pin: string | null };
  fulfilment: "delivery" | "pickup";
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number | null;
  total: number;
  holdExpiresAt: string;
  remindedAt: string | null;
  paidAt: string | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface OrderEvent {
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  actorType: "system" | "customer" | "staff";
  note: string | null;
  at: string;
}

export interface OrderPolicy {
  upiId: string | null;
  upiName: string | null;
  holdHours: number;
  remindAfterHours: number;
  delivery: boolean;
  pickup: boolean;
  pickupAddress: string | null;
}

/** Whether the customer got a message about the decision. */
export type CustomerNotice = "sent" | "window_closed" | "no_chat" | "none";

export const orderKeys = {
  all: (slug: string) => ["orders", slug] as const,
  one: (slug: string, id: string) => ["orders", slug, "one", id] as const,
  settings: (slug: string) => ["orders", slug, "settings"] as const,
};

/* ── Queries ────────────────────────────────────────────────────────── */

export function useOrders(slug: string, tab: OrderTab, enabled = true) {
  return useQuery({
    queryKey: [...orderKeys.all(slug), "list", tab],
    queryFn: () =>
      api<{ orders: Order[]; counts: Record<string, number>; ready: boolean }>(
        `/api/hotels/${slug}/orders?tab=${tab}`,
      ),
    enabled: Boolean(slug) && enabled,
    placeholderData: (previous) => previous,
    // Requests expire on their own; keep the list current without a reload.
    refetchInterval: 60_000,
  });
}

export function useConversationOrders(slug: string, conversationId: string | null) {
  return useQuery({
    queryKey: [...orderKeys.all(slug), "conversation", conversationId ?? ""],
    queryFn: () =>
      api<{ orders: Order[] }>(`/api/hotels/${slug}/orders?conversationId=${conversationId}`),
    enabled: Boolean(slug && conversationId),
  });
}

export function useOrder(slug: string, id: string | null) {
  return useQuery({
    queryKey: orderKeys.one(slug, id ?? ""),
    queryFn: () => api<{ order: Order; events: OrderEvent[] }>(`/api/hotels/${slug}/orders/${id}`),
    enabled: Boolean(id),
  });
}

export function useOrderSettings(slug: string) {
  return useQuery({
    queryKey: orderKeys.settings(slug),
    queryFn: () => api<OrderPolicy>(`/api/hotels/${slug}/orders/settings`),
    enabled: Boolean(slug),
  });
}

/* ── Mutations ──────────────────────────────────────────────────────── */

export function useDecideOrder(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      action,
      note,
      quantities,
      deliveryCharge,
    }: {
      id: string;
      action: OrderAction;
      note?: string;
      quantities?: number[];
      deliveryCharge?: number;
    }) =>
      post<{ order: Order; customerNotice: CustomerNotice }>(`/api/hotels/${slug}/orders/${id}/${action}`, {
        ...(note?.trim() ? { note: note.trim() } : {}),
        ...(quantities ? { quantities } : {}),
        ...(deliveryCharge !== undefined ? { deliveryCharge } : {}),
      }),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: orderKeys.all(slug) });
      // Confirming and cancelling change stock.
      void client.invalidateQueries({ queryKey: ["products", slug] });
    },
  });
}

export function useMarkPaid(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, paid }: { id: string; paid: boolean }) =>
      post<{ order: Order }>(`/api/hotels/${slug}/orders/${id}/paid`, { paid }),
    onSettled: () => void client.invalidateQueries({ queryKey: orderKeys.all(slug) }),
  });
}

export function useSaveOrderSettings(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<OrderPolicy>) =>
      api<OrderPolicy>(`/api/hotels/${slug}/orders/settings`, {
        method: "PUT",
        body: JSON.stringify(patch),
      }),
    onSuccess: (policy) => {
      client.setQueryData(orderKeys.settings(slug), policy);
      void client.invalidateQueries({ queryKey: orderKeys.all(slug) });
    },
  });
}

/* ── Helpers ────────────────────────────────────────────────────────── */

/** "Navy Blue / M" */
export function variantOf(item: Pick<OrderItem, "colour" | "size">): string {
  return [item.colour, item.size].filter(Boolean).join(" / ");
}

/** "+91 98765 43210" for a 10-digit Indian number; anything else as given. */
export function phoneLabel(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, "");
  return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : phone;
}

/** Subtotal of what is kept, in paise. */
export function keptSubtotal(items: OrderItem[], kept: number[]): number {
  return items.reduce((sum, item, index) => sum + item.unitPrice * (kept[index] ?? item.quantity), 0);
}
