"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { API_URL } from "./config";
import { keys } from "./queries";

const EVENTS = [
  "message.created",
  "message.updated",
  "conversation.updated",
  "reservation.updated",
  "order.updated",
] as const;

/**
 * Subscribes to the hotel's Server-Sent Events and refetches whatever changed.
 * EventSource reconnects by itself; `connected` drives the "Live" indicator.
 */
export function useHotelEvents(slug: string | null): { connected: boolean } {
  const client = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!slug) return;
    const source = new EventSource(`${API_URL}/api/hotels/${slug}/events`, {
      withCredentials: true,
    });

    const onChange = (event: MessageEvent<string>) => {
      let conversationId: string | null = null;
      try {
        conversationId = (JSON.parse(event.data) as { conversationId?: string }).conversationId ?? null;
      } catch {
        // A malformed event still means "something changed".
      }
      void client.invalidateQueries({ queryKey: [...keys.conversations(slug), "list"] });
      void client.invalidateQueries({ queryKey: ["overview", slug] });
      void client.invalidateQueries({ queryKey: ["leads", slug] });
      void client.invalidateQueries({ queryKey: ["reservations", slug] });
      void client.invalidateQueries({ queryKey: ["orders", slug] });
      if (conversationId) {
        void client.invalidateQueries({ queryKey: keys.conversation(slug, conversationId) });
      }
    };

    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    for (const type of EVENTS) source.addEventListener(type, onChange);

    return () => {
      for (const type of EVENTS) source.removeEventListener(type, onChange);
      source.close();
      setConnected(false);
    };
  }, [client, slug]);

  return { connected };
}
