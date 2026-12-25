"use client";

import {
  Bot,
  CalendarCheck,
  CheckCircle2,
  Copy,
  ExternalLink,
  Hand,
  Loader2,
  ShoppingBag,
  UserCheck,
  UserMinus,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useHotel } from "@/components/shell/hotel-context";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";
import { displayName, handle, windowLeft } from "@/lib/format";
import { industryOf } from "@/lib/industry";
import { useConversationOrders } from "@/lib/orders";
import { money } from "@/lib/reservations";
import { useAssign, useConversation, useOlderMessages, useResolve, useResume } from "@/lib/queries";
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
  const resume = useResume(slug, conversation.id);
  const shop = industryOf(useHotel().hotel) === "retail";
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
          {conversation.trace ? <TraceSession trace={conversation.trace} /> : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
          {conversation.status === "resolved" ? (
            <span
              title={copy.conversation.resolvedHint}
              className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700"
            >
              <CheckCircle2 className="size-3" />
              {copy.conversation.resolved}
            </span>
          ) : conversation.botPaused ? (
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
          {shop && conversation.botPaused && conversation.status !== "resolved" && conversation.status !== "opted_out" ? (
            <Button
              variant="outline"
              disabled={resume.isPending}
              title={copy.conversation.turnOnHint}
              onClick={() => resume.mutate(undefined, { onError })}
            >
              <Bot className="size-4" />
              {copy.conversation.turnOn}
            </Button>
          ) : null}
          {conversation.status !== "resolved" && conversation.status !== "opted_out" ? (
            <Button
              disabled={resolve.isPending}
              title={copy.conversation.resolvedHint}
              onClick={() => resolve.mutate(undefined, { onError })}
            >
              <CheckCircle2 className="size-4" />
              {copy.conversation.resolve}
            </Button>
          ) : null}
        </div>
      </header>

      <StayBar conversation={conversation} />
      {shop ? <OrderBar slug={slug} conversationId={conversation.id} /> : null}
      {conversation.status === "waiting_human" && conversation.handoff?.reason === "automatic_replies" ? (
        <p className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          {copy.conversation.looksAutomated}
        </p>
      ) : null}
      {conversation.ownerAttention && conversation.status !== "resolved" ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <p>
            {copy.conversation.ownerQuestion} <q className="font-medium">{conversation.ownerAttention.question}</q>
          </p>
          {/* Website chats can't be replied to from here. */}
          {conversation.channel !== "web" ? (
            <p className="text-xs text-amber-800">{copy.conversation.ownerQuestionHint}</p>
          ) : null}
        </div>
      ) : null}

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

const FIELD_LABEL: Record<string, string> = {
  checkIn: "check-in",
  checkOut: "check-out",
  adults: "guests",
  children: "children",
  rooms: "rooms",
};

/**
 * The stay the assistant has collected, kept beside the conversation so staff
 * do not have to open another page to see what the guest asked for. It reads
 * the turn context rather than a second request, and links to the enquiries
 * page where the status can be moved.
 */
function StayBar({ conversation }: { conversation: ConversationDetail }) {
  const stay = conversation.context?.stay;
  const context = conversation.context;
  if (!stay && context?.stage !== "booking") return null;

  const format = (iso?: string | null) => {
    if (!iso) return null;
    const date = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(date);
  };
  const checkIn = format(stay?.checkIn);
  const checkOut = format(stay?.checkOut);
  const range =
    checkIn && checkOut
      ? `${checkIn} → ${checkOut}`
      : checkIn
        ? `from ${checkIn}`
        : checkOut
          ? `until ${checkOut}`
          : copy.conversation.stayNoDates;

  const bits: string[] = [];
  if (stay?.adults) bits.push(`${stay.adults} ${stay.adults === 1 ? "adult" : "adults"}`);
  if (stay?.children) bits.push(`${stay.children} ${stay.children === 1 ? "child" : "children"}`);
  if (stay?.rooms) bits.push(`${stay.rooms} ${stay.rooms === 1 ? "room" : "rooms"}`);
  if (context?.selectedRoom) bits.push(context.selectedRoom);

  const pending = (context?.pendingFields ?? []).map((field) => FIELD_LABEL[field] ?? field);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-indigo-100 bg-indigo-50/60 px-4 py-2 text-xs text-indigo-900">
      <CalendarCheck className="size-4 text-indigo-500" />
      <span className="font-semibold">{copy.conversation.stayRequest}</span>
      <span>{range}</span>
      {bits.length ? <span className="text-indigo-700/80">{bits.join(" · ")}</span> : null}
      {pending.length ? (
        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800">
          {copy.conversation.stayNeeds(pending.join(", "))}
        </span>
      ) : null}
      <Link
        href="/inquiries"
        className="ml-auto font-medium text-indigo-600 hover:text-indigo-800 hover:underline"
      >
        {copy.conversation.viewEnquiries}
      </Link>
    </div>
  );
}

const ORDER_LABEL: Record<string, string> = {
  requested: "waiting for you",
  confirmed: "confirmed",
  rejected: "rejected",
  expired: "expired",
  cancelled: "cancelled",
  completed: "completed",
};

/** The customer's latest order, if they sent one, with a link to it. */
function OrderBar({ slug, conversationId }: { slug: string; conversationId: string }) {
  const { data } = useConversationOrders(slug, conversationId);
  const order = data?.orders[0];
  if (!order) return null;
  const waiting = order.status === "requested";
  // What the shop kept, once it decided.
  const items = order.items.filter((item) => (item.confirmedQuantity ?? item.quantity) > 0).length;
  return (
    <Link
      href="/orders"
      className={
        waiting
          ? "flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 hover:bg-amber-100/70"
          : "flex items-center gap-2 border-b bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
      }
    >
      <ShoppingBag className="size-4 shrink-0" />
      <span className="min-w-0 truncate">
        Order <span className="font-medium">{order.code}</span> · {items} item
        {items === 1 ? "" : "s"} · {money(order.total)} · {ORDER_LABEL[order.status] ?? order.status}
        {order.paidAt ? " · paid" : ""}
      </span>
      <span className="ml-auto shrink-0 text-xs font-medium text-indigo-600">Open orders</span>
    </Link>
  );
}

/** Platform admins: the chat's Langfuse session, to copy or open. */
function TraceSession({ trace }: { trace: NonNullable<ConversationDetail["trace"]> }) {
  const copyId = () =>
    navigator.clipboard
      .writeText(trace.sessionId)
      .then(() => toast.success(copy.conversation.traceCopied))
      .catch(() => toast.error(copy.conversation.traceCopy));
  return (
    <div className="mt-0.5 flex max-w-full items-center gap-1.5 text-[11px] text-muted-foreground">
      <span className="shrink-0">{copy.conversation.traceSession}:</span>
      <code className="truncate font-mono" title={trace.sessionId}>
        {trace.sessionId}
      </code>
      <button
        type="button"
        onClick={copyId}
        title={copy.conversation.traceCopy}
        aria-label={copy.conversation.traceCopy}
        className="shrink-0 rounded p-0.5 hover:bg-slate-100 hover:text-slate-700"
      >
        <Copy className="size-3" />
      </button>
      {trace.url ? (
        <a
          href={trace.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-0.5 font-medium text-indigo-600 hover:underline"
        >
          {copy.conversation.traceOpen}
          <ExternalLink className="size-3" />
        </a>
      ) : null}
    </div>
  );
}
