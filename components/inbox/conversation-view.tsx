"use client";

import { Bot, Hand, Loader2, UserCheck, UserMinus } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";
import { displayName, handle, windowLeft } from "@/lib/format";
import { useAssign, useConversation, useOlderMessages, useResolve } from "@/lib/queries";
import type { ConversationDetail } from "@/lib/types";
import { ChannelBadge } from "./channel-badge";
import { Composer } from "./composer";
import { MessageBubble } from "./message-bubble";

export function ConversationView({ slug, id, userId }: { slug: string; id: string; userId: string }) {
  const { data: conversation, isPending, error } = useConversation(slug, id);

  if (isPending) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="ml-auto h-16 w-1/2" />
      </div>
    );
  }
  if (!conversation) {
    return <p className="p-6 text-sm text-destructive">{error?.message ?? "Conversation not found."}</p>;
  }
  return <Loaded key={id} slug={slug} conversation={conversation} userId={userId} />;
}

function Loaded({ slug, conversation, userId }: { slug: string; conversation: ConversationDetail; userId: string }) {
  const assign = useAssign(slug, conversation.id);
  const resolve = useResolve(slug, conversation.id);
  const older = useOlderMessages(slug, conversation.id, conversation.messages[0]?.id ?? null);
  const scroller = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => Date.now());

  // Tick the reply-window countdown once a minute.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const olderMessages = older.data?.pages.slice().reverse().flatMap((page) => page.messages) ?? [];
  const messages = [...olderMessages, ...conversation.messages];
  // The detail view returns up to 100; fewer means there's nothing above.
  const canLoadOlder = older.data ? older.hasNextPage : conversation.messages.length >= 100;

  // Stick to the bottom when a new message arrives.
  const lastId = conversation.messages.at(-1)?.id;
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [lastId]);

  const name = displayName(conversation.contact, conversation.channelUserId, conversation.channel);
  const left = windowLeft(conversation.serviceWindowEndsAt, now);
  const mine = conversation.assignedTo === userId;
  const onError = (error: Error) => toast.error(error.message);

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b bg-white px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate font-semibold text-[#1E1B4B]">{name}</h2>
            <ChannelBadge channel={conversation.channel} />
          </div>
          <div className="text-xs text-muted-foreground">
            {handle(conversation.contact, conversation.channelUserId, conversation.channel)}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
          {conversation.botPaused ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
              <Hand className="size-3" />
              {copy.conversation.botPaused}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-teal-700">
              <Bot className="size-3" />
              {copy.conversation.botActive}
            </span>
          )}
          {conversation.channel !== "web" ? (
            conversation.status === "opted_out" ? (
              <span className="rounded-full bg-red-50 px-2 py-0.5 text-red-700">{copy.conversation.optedOut}</span>
            ) : left ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">
                {copy.conversation.windowLeft(left)}
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">
                {copy.conversation.windowClosed}
              </span>
            )
          ) : null}
          {conversation.assignedTo ? (
            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-indigo-800">
              {mine ? copy.conversation.assignedToYou : copy.conversation.assignedToOther}
            </span>
          ) : null}
        </div>

        <div className="ml-auto flex gap-2">
          {mine ? (
            <Button variant="outline" disabled={assign.isPending} onClick={() => assign.mutate(null, { onError })}>
              <UserMinus className="size-4" />
              {copy.conversation.release}
            </Button>
          ) : (
            <Button variant="outline" disabled={assign.isPending} onClick={() => assign.mutate("me", { onError })}>
              <UserCheck className="size-4" />
              {copy.conversation.assignToMe}
            </Button>
          )}
          {conversation.botPaused || conversation.status === "waiting_human" ? (
            <Button disabled={resolve.isPending} onClick={() => resolve.mutate(undefined, { onError })}>
              <Bot className="size-4" />
              {copy.conversation.resolve}
            </Button>
          ) : null}
        </div>
      </header>

      <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 px-4 py-4">
        {canLoadOlder ? (
          <div className="flex justify-center">
            <Button
              variant="ghost"
              size="sm"
              disabled={older.isFetching}
              onClick={() => void (older.data ? older.fetchNextPage() : older.refetch())}
            >
              {older.isFetching ? <Loader2 className="size-3 animate-spin" /> : null}
              {copy.inbox.loadOlder}
            </Button>
          </div>
        ) : null}
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
      </div>

      <Composer slug={slug} conversation={conversation} />
    </div>
  );
}
