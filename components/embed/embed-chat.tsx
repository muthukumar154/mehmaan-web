"use client";

import { CalendarCheck, ChevronLeft, ChevronRight, FileText, Loader2, Phone, SendHorizontal, Utensils, X } from "lucide-react";
import { useParams } from "next/navigation";
import { use, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import { BookingForm } from "@/components/booking/booking-form";
import {
  apiFieldErrors,
  BOOK_A_ROOM_VALUE,
  childAgeLabel,
  type BookingFormErrors,
  type BookingFormPayload,
} from "@/lib/booking";
import { API_URL } from "@/lib/config";
import { initials } from "@/lib/format";
import { industryOf, type Industry } from "@/lib/industry";

interface HotelInfo {
  slug: string;
  name: string;
  industry?: Industry;
  agentName: string;
  greeting: string | null;
  /** The welcome photo, MP4 or PDF, shown with the greeting. */
  welcomeMedia?: { kind: "image" | "video" | "pdf"; name: string; url: string } | null;
  /** Book a room + catalogue categories; replace the starter suggestions. */
  welcomeOptions?: Array<{ title: string; value: string }> | null;
  city: string | null;
  phone: string | null;
  /** Today at the hotel (YYYY-MM-DD): the booking form's earliest check-in. */
  today?: string;
}

/** A catalogue answer: cards to browse, or one item's photo and PDF. */
interface ChatContent {
  kind: "category" | "item" | "rooms" | "product";
  intro: string;
  cards: Array<{
    id: string;
    title: string;
    subtitle: string;
    imageUrl: string | null;
    value: string;
    room?: RoomDetail | null;
  }>;
  images: Array<{ url: string; caption: string | null }>;
  document: { url: string; label: string } | null;
}

/** A live room option: room, meal plan and the price for the whole stay. */
interface RoomDetail {
  name: string;
  mealPlan: string | null;
  currency: string;
  nightlyRate: number | null;
  total: number | null;
  nights: number | null;
  roomsLeft: number | null;
}

interface ChatMessage {
  id: string;
  from: "guest" | "assistant" | "system";
  text: string;
  content?: ChatContent | null;
  /** Quick replies (e.g. Confirm / Edit); shown only under the latest reply. */
  options?: Array<{ title: string; value: string }>;
  /** Link button (e.g. Complete booking). */
  link?: { label: string; url: string } | null;
}

interface ChatResponse {
  sessionId: string;
  reply: string | null;
  awaitingStaff: boolean;
  needsHuman: boolean;
  content?: ChatContent | null;
  options?: Array<{ title: string; value: string }>;
  link?: { label: string; url: string } | null;
}

const SUGGESTIONS: Record<Industry, string[]> = {
  hotel: ["Is breakfast included?", "What time is check-in?", "Do you have parking?"],
  retail: ["Is COD available?", "How long does delivery take?", "Can I exchange?"],
  realty: ["2BHK for rent near me?", "Plots under 40 lakh?", "Do you help with home loans?"],
};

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
  // "Book a room" opens the booking form over the chat.
  const [bookingOpen, setBookingOpen] = useState(false);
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

  /** The session the API keys this guest's conversation on; made on first use. */
  function sessionId(): string {
    const saved = storage()?.getItem(`${storeKey}.session`);
    if (saved) return saved;
    const fresh = crypto.randomUUID().replace(/-/g, "");
    try {
      storage()?.setItem(`${storeKey}.session`, fresh);
    } catch {
      // Without storage each visit starts a new conversation.
    }
    return fresh;
  }

  function appendReply(body: ChatResponse) {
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
      {
        id: crypto.randomUUID(),
        from: body.reply ? "assistant" : "system",
        text: replyText,
        content: body.reply ? (body.content ?? null) : null,
        // Cards carry their own buttons; otherwise show the reply's quick replies.
        // Other cards carry their own buttons.
        options:
          body.reply && (body.content?.kind === "product" || !body.content?.cards?.length) ? (body.options ?? []) : [],
        link: body.reply && body.link?.url?.startsWith("https://") ? body.link : null,
      },
    ]);
  }

  /** A tapped chip: "Book a room" opens the form, anything else is sent as text. */
  function pick(value: string) {
    if (value === BOOK_A_ROOM_VALUE && hotel?.today) {
      setBookingOpen(true);
      return;
    }
    void send(value);
  }

  async function submitBooking(form: BookingFormPayload): Promise<BookingFormErrors | null> {
    try {
      const response = await fetch(`${API_URL}/api/hotels/${slug}/chat/booking`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId: sessionId(), form, clientMessageId: crypto.randomUUID() }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as unknown;
        const fields = apiFieldErrors(body);
        return Object.keys(fields).length ? fields : { form: "Something went wrong. Please try again." };
      }
      const body = (await response.json()) as ChatResponse;
      setBookingOpen(false);
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), from: "guest", text: bookingSummary(form) },
      ]);
      appendReply(body);
      return null;
    } catch {
      return { form: "No connection. Check your internet and try again." };
    }
  }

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
      appendReply((await response.json()) as ChatResponse);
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
    <div className="relative flex h-full flex-col bg-white">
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
        {hotel?.welcomeMedia ? <WelcomeMedia media={hotel.welcomeMedia} /> : null}
        <Bubble from="assistant">
          {hotel?.greeting ??
            (hotel && industryOf(hotel) === "retail"
              ? `Hi! Welcome to ${hotel.name}. Send a product code to see its price and sizes.`
              : `Hi! I'm ${agent}, the virtual assistant for ${hotel?.name ?? "the hotel"}. Ask me anything about your stay.`)}
        </Bubble>
        {messages.length === 0 ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {(hotel?.welcomeOptions?.length
              ? hotel.welcomeOptions
              : SUGGESTIONS[industryOf(hotel ?? {})].map((suggestion) => ({ title: suggestion, value: suggestion }))
            ).map((option) => (
              <button
                key={option.title}
                onClick={() => pick(option.value)}
                className="rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-50"
              >
                {option.title}
              </button>
            ))}
          </div>
        ) : null}
        {messages.map((message, index) => (
          <div key={message.id} className="space-y-2">
            {message.content ? (
              <ContentReply
                text={message.text}
                content={message.content}
                disabled={sending}
                onPick={(value) => void send(value)}
              />
            ) : (
              <Bubble from={message.from}>{message.text}</Bubble>
            )}
            {message.link ? (
              <a
                href={message.link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                {message.link.label} ↗
              </a>
            ) : null}
            {message.options?.length && index === messages.length - 1 ? (
              <div className="flex flex-wrap gap-2">
                {message.options.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    disabled={sending}
                    onClick={() => pick(option.value)}
                    className="rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-50 disabled:opacity-50"
                  >
                    {option.title}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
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

      {bookingOpen && hotel?.today ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Book a room"
          className="absolute inset-0 z-20 flex animate-rise flex-col bg-white"
        >
          <div className="flex items-center gap-3 border-b px-4 py-3">
            <span className="grid size-9 place-items-center rounded-full bg-indigo-50 text-indigo-600">
              <CalendarCheck className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#1E1B4B]">Book a room</p>
              <p className="truncate text-xs text-slate-500">{agent} will reply here with availability.</p>
            </div>
            <button
              type="button"
              aria-label="Close booking form"
              onClick={() => setBookingOpen(false)}
              className="grid size-9 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto bg-slate-50 px-4 py-5">
            <BookingForm compact minCheckIn={hotel.today} onSubmit={submitBooking} submitLabel="Check availability" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** The guest's side of the chat after sending the form, e.g. "12 Jan → 14 Jan · 2 adults…". */
function bookingSummary(form: BookingFormPayload): string {
  const day = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const parts = [
    `${day(form.checkIn)} → ${day(form.checkOut)}`,
    `${form.adults} adult${form.adults === 1 ? "" : "s"}`,
    ...(form.children
      ? [
          `${form.children} child${form.children === 1 ? "" : "ren"} (${form.childAges
            .map((age) => childAgeLabel(age).toLowerCase())
            .join(", ")})`,
        ]
      : []),
    `${form.rooms} room${form.rooms === 1 ? "" : "s"}`,
  ];
  return `Booking request: ${parts.join(" · ")}${form.specialRequests ? `\n${form.specialRequests}` : ""}`;
}

/**
 * Catalogue replies: a category becomes a swipeable row of cards whose
 * Explore button asks about that item; an item shows its photo above the text
 * and its menu or brochure as a link.
 */
function ContentReply({
  text,
  content,
  disabled,
  onPick,
}: {
  text: string;
  content: ChatContent;
  disabled: boolean;
  onPick: (value: string) => void;
}) {
  if (content.kind === "rooms" && content.cards.length) {
    return (
      <div className="space-y-2">
        <Bubble from="assistant">{text}</Bubble>
        <RoomCards cards={content.cards} disabled={disabled} onPick={onPick} />
      </div>
    );
  }
  if (content.kind === "category" && content.cards.length) {
    return (
      <div className="space-y-2">
        <Bubble from="assistant">{content.intro}</Bubble>
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
          {content.cards.map((card) => (
            <div
              key={card.id}
              className="flex w-52 shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100"
            >
              {card.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={card.imageUrl} alt="" className="aspect-[16/10] w-full object-cover" loading="lazy" />
              ) : null}
              <div className="flex-1 space-y-0.5 p-3">
                <p className="text-sm font-semibold text-slate-900">{card.title}</p>
                {card.subtitle ? <p className="text-xs leading-relaxed text-slate-500">{card.subtitle}</p> : null}
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onPick(card.value)}
                className="border-t border-slate-100 py-2.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 disabled:opacity-50"
              >
                Explore
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }
  // A product is sent as one card; its choices follow as quick replies.
  const card = content.kind === "product" ? content.cards[0] : null;
  const photo = card?.imageUrl ? { url: card.imageUrl, caption: card.title } : content.images[0];
  return (
    <div className="w-fit max-w-[85%] overflow-hidden rounded-2xl rounded-bl-md bg-white shadow-sm ring-1 ring-slate-100">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo.url} alt={photo.caption ?? ""} className="max-h-56 w-full object-cover" loading="lazy" />
      ) : null}
      <p className="whitespace-pre-wrap px-3.5 py-2.5 text-sm leading-relaxed text-slate-800">{text}</p>
      {content.document ? (
        <a
          href={content.document.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 border-t border-slate-100 px-3.5 py-2.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
        >
          <FileText className="size-4" />
          {content.document.label}
        </a>
      ) : null}
    </div>
  );
}

/** Rooms below this many left get an "Only N left" badge. */
const FEW_LEFT = 5;

function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString("en-IN")}`;
  }
}

function RoomCards({
  cards,
  disabled,
  onPick,
}: {
  cards: ChatContent["cards"];
  disabled: boolean;
  onPick: (value: string) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: cards.length < 2 });

  function measure() {
    const el = strip.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 24, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 24 });
  }
  function scroll(direction: 1 | -1) {
    const el = strip.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-room-card]");
    el.scrollBy({ left: direction * ((card?.offsetWidth ?? 240) + 12), behavior: "smooth" });
  }
  useEffect(measure, [cards.length]);

  return (
    <div className="relative">
      <div ref={strip} onScroll={measure} className="-mx-4 flex snap-x gap-3 overflow-x-auto scroll-smooth px-4 pb-1 [scrollbar-width:none]">
        {cards.map((card) => {
          const room = card.room;
          const name = room?.name ?? card.title;
          const left = room?.roomsLeft;
          return (
            <div
              key={card.id}
              data-room-card
              className="flex w-60 shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200"
            >
              {card.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={card.imageUrl} alt={name} className="aspect-[16/10] w-full object-cover" loading="lazy" />
              ) : (
                <div className="aspect-[16/10] w-full bg-slate-100" />
              )}
              <div className="flex flex-1 flex-col gap-2 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[15px] font-semibold leading-snug text-slate-900">{name}</p>
                  {left && left <= FEW_LEFT ? (
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                      Only {left} left
                    </span>
                  ) : null}
                </div>
                {room?.mealPlan ? (
                  <p className="flex items-start gap-1.5 text-xs text-slate-600">
                    <Utensils className="mt-px size-3.5 shrink-0 text-slate-500" />
                    {room.mealPlan}
                  </p>
                ) : null}
                <div className="mt-auto pt-1 text-xs text-slate-800">
                  {room?.total ? (
                    <p>
                      <span className="text-sm font-semibold">{money(room.total, room.currency)} total</span>
                      {room.nights ? ` · ${room.nights} night${room.nights === 1 ? "" : "s"}` : ""}, incl. taxes
                    </p>
                  ) : room?.nightlyRate ? (
                    <p>
                      <span className="text-sm font-semibold">{money(room.nightlyRate, room.currency)}</span> / night
                    </p>
                  ) : !room && card.subtitle ? (
                    <p className="text-slate-500">{card.subtitle}</p>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onPick(card.value)}
                className="border-t border-slate-100 py-2.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 disabled:opacity-50"
              >
                Book now
              </button>
            </div>
          );
        })}
      </div>
      {!edges.start ? (
        <button
          type="button"
          aria-label="Previous rooms"
          onClick={() => scroll(-1)}
          className="absolute left-1 top-[30%] grid size-8 place-items-center rounded-full bg-white/95 text-slate-700 shadow ring-1 ring-slate-200 hover:bg-white"
        >
          <ChevronLeft className="size-4" />
        </button>
      ) : null}
      {!edges.end ? (
        <button
          type="button"
          aria-label="More rooms"
          onClick={() => scroll(1)}
          className="absolute right-1 top-[30%] grid size-8 place-items-center rounded-full bg-white/95 text-slate-700 shadow ring-1 ring-slate-200 hover:bg-white"
        >
          <ChevronRight className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

function WelcomeMedia({ media }: { media: NonNullable<HotelInfo["welcomeMedia"]> }) {
  if (media.kind === "pdf") {
    return (
      <a
        href={media.url}
        target="_blank"
        rel="noreferrer"
        className="flex w-fit max-w-[85%] items-center gap-2 rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-sm font-medium text-indigo-600 shadow-sm ring-1 ring-slate-100 hover:bg-indigo-50"
      >
        <FileText className="size-4 shrink-0" />
        <span className="truncate">{media.name}</span>
      </a>
    );
  }
  return (
    <div className="w-fit max-w-[85%] overflow-hidden rounded-2xl rounded-bl-md bg-white shadow-sm ring-1 ring-slate-100">
      {media.kind === "video" ? (
        <video src={media.url} controls playsInline preload="metadata" className="max-h-64 w-full bg-black" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={media.url} alt="" className="max-h-64 w-full object-cover" />
      )}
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
