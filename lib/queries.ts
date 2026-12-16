"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { api, ApiError, post } from "./api";
import type { ConversationDetail, ConversationSummary, InboxFilter, Me, Message } from "./types";

export const keys = {
  me: ["me"] as const,
  conversations: (slug: string) => ["conversations", slug] as const,
  conversationList: (slug: string, filter: InboxFilter, q: string) =>
    ["conversations", slug, "list", filter, q] as const,
  conversation: (slug: string, id: string) => ["conversations", slug, "detail", id] as const,
  older: (slug: string, id: string) => ["conversations", slug, "older", id] as const,
};

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: () => api<Me>("/api/me"),
    // A 401/403 is an answer; a dropped connection (API restarting) is worth retrying.
    retry: (failures, error) => !(error instanceof ApiError) && failures < 5,
  });
}

function filterParams(filter: InboxFilter): Record<string, string> {
  switch (filter) {
    case "needs_human":
      return { status: "waiting_human" };
    case "mine":
      return { assignedTo: "me" };
    case "unassigned":
      return { assignedTo: "unassigned" };
    case "resolved":
      return { status: "resolved" };
    default:
      return {};
  }
}

export function useConversations(slug: string, filter: InboxFilter, q: string) {
  return useQuery({
    queryKey: keys.conversationList(slug, filter, q),
    queryFn: () => {
      const params = new URLSearchParams({ take: "50", ...filterParams(filter) });
      if (q.trim()) params.set("q", q.trim());
      return api<{ conversations: ConversationSummary[]; total: number }>(
        `/api/hotels/${slug}/conversations?${params}`,
      );
    },
    placeholderData: (previous) => previous,
  });
}

export function useConversation(slug: string, id: string | null) {
  return useQuery({
    queryKey: keys.conversation(slug, id ?? "none"),
    queryFn: () =>
      api<{ conversation: ConversationDetail }>(`/api/hotels/${slug}/conversations/${id}`).then(
        (response) => response.conversation,
      ),
    enabled: Boolean(id),
  });
}

/** Pages above the latest 100 messages the detail view already has. */
export function useOlderMessages(slug: string, id: string, oldestId: string | null) {
  return useInfiniteQuery({
    queryKey: keys.older(slug, id),
    initialPageParam: oldestId,
    queryFn: ({ pageParam }) =>
      api<{ messages: Message[]; hasMore: boolean }>(
        `/api/hotels/${slug}/conversations/${id}/messages?take=50&before=${pageParam}`,
      ),
    getNextPageParam: (last) => (last.hasMore ? (last.messages[0]?.id ?? null) : null),
    enabled: false,
  });
}

function refreshConversation(client: QueryClient, slug: string, id: string) {
  void client.invalidateQueries({ queryKey: keys.conversation(slug, id) });
  void client.invalidateQueries({ queryKey: [...keys.conversations(slug), "list"] });
  // The sidebar counts chats that wait for a person.
  void client.invalidateQueries({ queryKey: ["overview", slug] });
}

export function useAssign(slug: string, id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (userId: string | null) =>
      post(`/api/hotels/${slug}/conversations/${id}/assign`, { userId }),
    onSettled: () => refreshConversation(client, slug, id),
  });
}

export function useResolve(slug: string, id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => post(`/api/hotels/${slug}/conversations/${id}/resolve`),
    onSettled: () => refreshConversation(client, slug, id),
  });
}

/** Shops: the assistant answers again without closing the chat. */
export function useResume(slug: string, id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => post(`/api/hotels/${slug}/conversations/${id}/resume`),
    onSettled: () => refreshConversation(client, slug, id),
  });
}

export function useReply(slug: string, id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { text: string; clientMessageId: string }) =>
      post<{ queued: boolean; messageId: string; duplicate: boolean }>(
        `/api/hotels/${slug}/conversations/${id}/reply`,
        input,
      ),
    // Show the reply straight away; the refetch replaces it with the real row.
    onMutate: async (input) => {
      const key = keys.conversation(slug, id);
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<ConversationDetail>(key);
      if (previous) {
        const optimistic: Message = {
          id: `pending-${input.clientMessageId}`,
          direction: "outbound",
          role: "staff",
          type: "text",
          text: input.text,
          mediaId: null,
          payload: { delivery: { status: "pending" } },
          createdAt: new Date().toISOString(),
        };
        client.setQueryData<ConversationDetail>(key, {
          ...previous,
          messages: [...previous.messages, optimistic],
        });
      }
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) client.setQueryData(keys.conversation(slug, id), context.previous);
    },
    onSettled: () => refreshConversation(client, slug, id),
  });
}
