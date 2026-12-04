"use client";

import { Loader2, Phone, SendHorizontal, X } from "lucide-react";
import { useParams } from "next/navigation";
import { use, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import { API_URL } from "@/lib/config";
import { initials } from "@/lib/format";

interface HotelInfo {
  slug: string;
  name: string;
  agentName: string;
  greeting: string | null;
  city: string | null;
  phone: string | null;
}

interface ChatMessage {
  id: string;
  from: "guest" | "assistant" | "system";
  text: string;
}

interface ChatResponse {
  sessionId: string;
  reply: string | null;
  awaitingStaff: boolean;
  needsHuman: boolean;
}

const SUGGESTIONS = ["Is breakfast included?", "What time is check-in?", "Do you have parking?"];

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The guest-facing chat, shown inside the widget iframe or on its own page. */
export function EmbedChat() {
  use(browser("The chat restores its history and session from localStorage."));
  const { slug } = useParams<{ slug: string }>();
  const storeKey = `mehmaan.chat.${slug}`;
  const [hotel, setHotel] = useState<HotelInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = storage()?.getItem(`${storeKey}.messages`);
      return saved ? (JSON.parse(saved) as ChatMessage[]) : [];
    } catch {
      return [];
    }
  });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  // Inside the widget iframe (not the settings preview) the header gets a close button.
  const embedded =
    typeof window !== "undefined" &&
    window.self !== window.top &&
    new URLSearchParams(window.location.search).get("preview") !== "1";

  useEffect(() => {
    fetch(`${API_URL}/api/public/hotels/${slug}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((body: { hotel: HotelInfo }) => setHotel(body.hotel))
      .catch(() => setFailed(true));
  }, [slug]);

  useEffect(() => {
    try {
      storage()?.setItem(`${storeKey}.messages`, JSON.stringify(messages.slice(-50)));
    } catch {
      // Storage full or blocked: the chat still works for this visit.
    }
  }, [messages, storeKey]);

  useLayoutEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  async function send(message: string) {
    const value = message.trim();
    if (!value || sending) return;
    setText("");
    setMessages((current) => [...current, { id: crypto.randomUUID(), from: "guest", text: value }]);
    setSending(true);
    try {
      const response = await fetch(`${API_URL}/api/hotels/${slug}/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message: value,
          sessionId: storage()?.getItem(`${storeKey}.session`) ?? undefined,
          clientMessageId: crypto.randomUUID(),
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? "Something went wrong.");
      }
      const body = (await response.json()) as ChatResponse;
      try {
        storage()?.setItem(`${storeKey}.session`, body.sessionId);
      } catch {
        // Without storage each visit starts a new conversation.
      }
      const replyText =
        body.reply ??
        `Thanks! I've passed this to the team at ${hotel?.name ?? "the hotel"}.${
          hotel?.phone ? ` For a quicker answer, call or WhatsApp ${hotel.phone}.` : ""
        }`;
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), from: body.reply ? "assistant" : "system", text: replyText },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), from: "system", text: (error as Error).message || "Couldn't send. Try again." },
      ]);
    } finally {
      setSending(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(text);
  }

  const agent = hotel?.agentName ?? "Assistant";

  if (failed) {
    return (
      <div className="grid h-full place-items-center bg-white p-6 text-center text-sm text-slate-500">
        This chat isn&apos;t available right now.
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-white">
      <header className="relative overflow-hidden bg-night px-5 pb-5 pt-4 text-white">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-30" />
        <div className="relative flex items-center gap-3">
          <span className="relative grid size-10 place-items-center rounded-full bg-brand text-sm font-bold ring-2 ring-white/20">
            {initials(agent)}
            <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-[#0b0a24] bg-teal-400" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{agent}</p>
            <p className="truncate text-xs text-indigo-100/70">
              {hotel ? `${hotel.name}${hotel.city ? ` · ${hotel.city}` : ""}` : "Connecting…"}
            </p>
          </div>
          {hotel?.phone ? (
            <a
              href={`tel:${hotel.phone}`}
              aria-label="Call the hotel"
              className="grid size-9 place-items-center rounded-full bg-white/10 transition hover:bg-white/20"
            >
              <Phone className="size-4" />
            </a>
          ) : null}
          {embedded ? (
            <button
              aria-label="Close chat"
              onClick={() => window.parent.postMessage({ type: "mehmaan:close" }, "*")}
              className="grid size-9 place-items-center rounded-full bg-white/10 transition hover:bg-white/20"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
      </header>

      <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-5">
        <Bubble from="assistant">
          {hotel?.greeting ?? `Hi! I'm ${agent}, the virtual assistant for ${hotel?.name ?? "the hotel"}. Ask me anything about your stay.`}
        </Bubble>
        {messages.length === 0 ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => void send(suggestion)}
                className="rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-50"
              >
                {suggestion}
              </button>
            ))}
          </div>
        ) : null}
        {messages.map((message) => (
          <Bubble key={message.id} from={message.from}>
            {message.text}
          </Bubble>
        ))}
        {sending ? (
          <div className="flex w-fit items-center gap-1 rounded-2xl rounded-bl-md bg-white px-4 py-3 shadow-sm ring-1 ring-slate-100">
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                className="size-1.5 animate-bounce rounded-full bg-slate-400"
                style={{ animationDelay: `${dot * 150}ms` }}
              />
            ))}
          </div>
        ) : null}
      </div>

      <form onSubmit={onSubmit} className="border-t bg-white p-3">
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5 pl-4 focus-within:border-indigo-300 focus-within:ring-3 focus-within:ring-indigo-100">
          <input
            value={text}
            onChange={(event) => setText(event.target.value.slice(0, 2000))}
            placeholder="Type your message…"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            aria-label="Message"
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            aria-label="Send"
            className="grid size-9 place-items-center rounded-xl bg-brand text-white transition disabled:opacity-40"
          >
            {sending ? <Loader2 className="size-4 animate-spin" /> : <SendHorizontal className="size-4" />}
          </button>
        </div>
        <p className="mt-2 text-center text-[10px] text-slate-400">
          Powered by <span className="font-semibold text-slate-500">Mehmaan AI</span> · Replies are AI-generated
        </p>
      </form>
    </div>
  );
}

function Bubble({ from, children }: { from: ChatMessage["from"]; children: React.ReactNode }) {
  if (from === "guest") {
    return (
      <div className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand px-3.5 py-2.5 text-sm leading-relaxed text-white shadow-sm">
        {children}
      </div>
    );
  }
  return (
    <div
      className={
        from === "system"
          ? "w-fit max-w-[90%] rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm leading-relaxed text-amber-900 ring-1 ring-amber-200"
          : "w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 shadow-sm ring-1 ring-slate-100"
      }
    >
      {children}
    </div>
  );
}
