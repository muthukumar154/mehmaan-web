"use client";

import { ChevronLeft, MessagesSquare } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import { useHotel } from "@/components/shell/hotel-context";
import { copy } from "@/lib/copy";
import { useConversations } from "@/lib/queries";
import type { InboxFilter } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ConversationList } from "./conversation-list";
import { ConversationView } from "./conversation-view";

/** The conversation a URL opens: /inbox/<id>, or the older /inbox?c=<id>. */
function idFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const match = /^\/inbox\/([^/?#]+)/.exec(window.location.pathname);
  return match ? decodeURIComponent(match[1]) : new URLSearchParams(window.location.search).get("c");
}

const inboxPath = (id: string | null) => (id ? `/inbox/${encodeURIComponent(id)}` : "/inbox");

/** `initialId`: the conversation in the URL (/inbox/<id>). */
export function Inbox({ initialId = null }: { initialId?: string | null } = {}) {
  const { me, hotel, live: connected } = useHotel();
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  // Each conversation has its own address, /inbox/<id>, so it can be shared,
  // reloaded and reached with Back.
  const [selectedId, setSelectedId] = useState<string | null>(() => initialId ?? idFromUrl());
  const select = (id: string | null) => {
    setSelectedId(id);
    if (window.location.pathname !== inboxPath(id)) window.history.pushState(null, "", inboxPath(id));
  };

  useEffect(() => {
    // An old /inbox?c=<id> link: show the conversation's own address instead.
    const opened = idFromUrl();
    if (opened && window.location.pathname !== inboxPath(opened)) {
      window.history.replaceState(null, "", inboxPath(opened));
    }
    const back = () => setSelectedId(idFromUrl());
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  const list = useConversations(hotel.slug, filter, deferredSearch);

  return (
    <div className="flex h-full">
      {/* A phone has room for the list or the chat, not both. */}
      <section
        className={cn(
          "w-full shrink-0 flex-col border-r bg-white lg:flex lg:w-[360px]",
          selectedId ? "hidden" : "flex",
        )}
      >
        <div className="flex items-center justify-between px-4 pt-4">
          <h1 className="text-lg font-semibold text-[#1E1B4B]">
            {copy.shell.inbox}
            {list.data ? (
              <span className="ml-2 text-sm font-normal text-muted-foreground">{list.data.total}</span>
            ) : null}
          </h1>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-xs",
              connected ? "text-teal-700" : "text-muted-foreground",
            )}
          >
            <span className={cn("size-2 rounded-full", connected ? "animate-pulse bg-[#0D9488]" : "bg-slate-300")} />
            {connected ? copy.inbox.live : copy.inbox.reconnecting}
          </span>
        </div>
        <div className="min-h-0 flex-1">
          <ConversationList
            conversations={list.data?.conversations}
            loading={list.isPending}
            filter={filter}
            onFilter={setFilter}
            search={search}
            onSearch={setSearch}
            selectedId={selectedId}
            onSelect={select}
            userId={me.user.id}
          />
        </div>
      </section>

      <section className={cn("min-w-0 flex-1 flex-col lg:flex", selectedId ? "flex" : "hidden")}>
        {selectedId ? (
          <>
            <button
              type="button"
              className="flex items-center gap-1 border-b bg-white px-3 py-2.5 text-sm font-medium text-indigo-700 lg:hidden"
              onClick={() => select(null)}
            >
              <ChevronLeft className="size-4" />
              {copy.inbox.back}
            </button>
            <div className="min-h-0 flex-1">
              <ConversationView
                key={`${hotel.slug}:${selectedId}`}
                slug={hotel.slug}
                id={selectedId}
                userId={me.user.id}
              />
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
            <MessagesSquare className="size-10 text-slate-300" />
            <p className="text-sm">{copy.inbox.pick}</p>
          </div>
        )}
      </section>
    </div>
  );
}
