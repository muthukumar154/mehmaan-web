"use client";

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";
import { displayName, handle, shortTime } from "@/lib/format";
import type { ConversationSummary, InboxFilter } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChannelBadge } from "./channel-badge";

const FILTERS: InboxFilter[] = ["all", "needs_human", "mine", "unassigned", "resolved"];

interface Props {
  conversations: ConversationSummary[] | undefined;
  loading: boolean;
  filter: InboxFilter;
  onFilter: (filter: InboxFilter) => void;
  search: string;
  onSearch: (value: string) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  userId: string;
}

export function ConversationList(props: Props) {
  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 border-b p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={props.search}
            onChange={(event) => props.onSearch(event.target.value)}
            placeholder={copy.inbox.search}
            className="pl-8"
            aria-label={copy.inbox.search}
          />
        </div>
        <div className="flex gap-1" role="tablist">
          {FILTERS.map((filter) => (
            <button
              key={filter}
              role="tab"
              aria-selected={props.filter === filter}
              onClick={() => props.onFilter(filter)}
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
                props.filter === filter
                  ? "bg-[#4338CA] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200",
              )}
            >
              {copy.inbox.filters[filter]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {props.loading && !props.conversations ? (
          <div className="space-y-3 p-3">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-14 w-full" />
            ))}
          </div>
        ) : props.conversations?.length ? (
          <ul>
            {props.conversations.map((conversation) => (
              <Row
                key={conversation.id}
                conversation={conversation}
                selected={conversation.id === props.selectedId}
                onSelect={() => props.onSelect(conversation.id)}
                userId={props.userId}
              />
            ))}
          </ul>
        ) : (
          <p className="p-6 text-center text-sm text-muted-foreground">{copy.inbox.empty}</p>
        )}
      </div>
    </div>
  );
}

function Row({
  conversation,
  selected,
  onSelect,
  userId,
}: {
  conversation: ConversationSummary;
  selected: boolean;
  onSelect: () => void;
  userId: string;
}) {
  const name = displayName(conversation.contact, conversation.channelUserId, conversation.channel);
  const needsHuman = conversation.status === "waiting_human";
  const resolved = conversation.status === "resolved";
  // The guest spoke last and nobody (bot or staff) has answered yet.
  const awaiting = conversation.lastMessageRole === "guest" && !resolved;
  const preview =
    (conversation.lastMessageRole && conversation.lastMessageRole !== "guest"
      ? `${conversation.lastMessageRole === "staff" ? "You" : "Bot"}: `
      : "") + (conversation.lastMessageText ?? "");

  return (
    <li>
      <button
        onClick={onSelect}
        aria-current={selected}
        className={cn(
          "flex w-full gap-3 border-b px-3 py-3 text-left transition-colors",
          selected ? "bg-indigo-50/70" : "hover:bg-slate-50",
        )}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className={cn("truncate text-sm", awaiting ? "font-semibold" : "font-medium")}>{name}</span>
            <ChannelBadge channel={conversation.channel} compact />
            <span className="ml-auto shrink-0 text-xs text-muted-foreground">
              {shortTime(conversation.lastMessageAt)}
            </span>
          </div>
          <div className="truncate text-xs text-muted-foreground">
            {handle(conversation.contact, conversation.channelUserId, conversation.channel)}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className={cn("truncate text-sm", awaiting ? "text-slate-900" : "text-slate-500")}>
              {preview}
            </span>
            {resolved ? (
              <span className="ml-auto shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                {copy.conversation.resolved}
              </span>
            ) : null}
            {needsHuman ? (
              <span className="ml-auto shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                {copy.inbox.filters.needs_human}
              </span>
            ) : null}
            {conversation.ownerAttention && !needsHuman && !resolved ? (
              <span className="ml-auto shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                {copy.conversation.needsAnswer}
              </span>
            ) : null}
            {conversation.assignedTo === userId ? (
              <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-medium text-indigo-800">
                {copy.inbox.filters.mine}
              </span>
            ) : null}
            {awaiting && !needsHuman && !conversation.ownerAttention ? (
              <span className="ml-auto size-2 shrink-0 rounded-full bg-[#0D9488]" aria-label={copy.inbox.awaitingReply} />
            ) : null}
          </div>
        </div>
      </button>
    </li>
  );
}
