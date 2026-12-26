import {
  AlertCircle,
  CalendarCheck,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  FileText,
  PhoneIncoming,
  Utensils,
  Video,
} from "lucide-react";
import { channelLabel, copy } from "@/lib/copy";
import { messageTime } from "@/lib/format";
import type { Message } from "@/lib/types";
import { cn } from "@/lib/utils";
import { readCallEntry, type CallEntry } from "@/lib/voice";

function DeliveryIcon({ status }: { status: string | undefined }) {
  switch (status) {
    case "pending":
      return <Clock className="size-3" aria-label="Sending" />;
    case "sent":
      return <Check className="size-3" aria-label="Sent" />;
    case "delivered":
      return <CheckCheck className="size-3" aria-label="Delivered" />;
    case "read":
      return <CheckCheck className="size-3 text-sky-300" aria-label="Read" />;
    case "failed":
      return <AlertCircle className="size-3 text-red-300" aria-label="Failed" />;
    default:
      return null;
  }
}

export function MessageBubble({ message }: { message: Message }) {
  if (message.role === "system" && message.type === "resolved") {
    const name = typeof message.payload?.name === "string" ? message.payload.name : null;
    return (
      <div className="flex items-center gap-3 py-2" role="separator">
        <span className="h-px flex-1 bg-emerald-200" />
        <span className="flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200">
            <CheckCircle2 className="size-3" />
            {copy.conversation.resolvedDivider(name)} · {messageTime(message.createdAt)}
          </span>
          <span className="mt-1 text-[10px] text-muted-foreground">{copy.conversation.newSessionNote}</span>
        </span>
        <span className="h-px flex-1 bg-emerald-200" />
      </div>
    );
  }
  const call = message.type === "call" ? readCallEntry(message.payload) : null;
  if (call) return <CallCard call={call} text={message.text} createdAt={message.createdAt} />;
  const inbound = message.direction === "inbound";
  const staff = message.role === "staff";
  const source = message.payload?.source;
  const fromApp = typeof source === "string" && source.endsWith("_app");
  const delivery = message.payload?.delivery;
  const interactive = message.payload?.interactive;
  const choice = message.payload?.choice;
  const offered = interactive?.options ?? [];
  const hasChoices = Boolean(offered.length || interactive?.cta);
  const form = message.type === "form" ? message.payload?.form : null;
  const content = message.payload?.content;
  const roomCards = content?.kind === "rooms" ? (content.cards ?? []) : [];
  const thumbs = content && !roomCards.length
    ? [...(content.cards ?? []).map((card) => card.imageUrl), ...(content.images ?? []).map((image) => image.url)].filter(
        (url): url is string => Boolean(url),
      )
    : [];

  const label = inbound
    ? null
    : fromApp
      ? copy.conversation.repliedInApp(channelLabel[source.replace(/_app$/, "")] ?? "phone")
      : staff
        ? copy.conversation.staff
        : message.payload?.intent === "welcome"
          ? `${copy.conversation.bot} · Welcome`
          : message.payload?.intent === "booking_form"
            ? `${copy.conversation.bot} · Booking form`
            : copy.conversation.bot;

  return (
    <div className={cn("flex", inbound ? "justify-start" : "justify-end")}>
      <div className={cn("max-w-[75%] space-y-1", inbound ? "items-start" : "items-end")}>
        {label ? <div className="px-1 text-right text-[11px] text-muted-foreground">{label}</div> : null}
        {form ? (
          <FormCard form={form} createdAt={message.createdAt} />
        ) : (
        <div
          className={cn(
            "rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words shadow-xs",
            inbound && "rounded-bl-md border bg-white text-slate-900",
            !inbound && staff && "rounded-br-md bg-[#4338CA] text-white",
            !inbound && !staff && "rounded-br-md bg-[#1E1B4B] text-white",
          )}
        >
          {message.text ?? <span className="italic opacity-75">[{message.type}]</span>}
          <div
            className={cn(
              "mt-1 flex items-center justify-end gap-1 text-[10px]",
              inbound ? "text-muted-foreground" : "text-white/70",
            )}
          >
            {messageTime(message.createdAt)}
            {inbound ? null : <DeliveryIcon status={delivery?.status} />}
          </div>
        </div>
        )}
        {!inbound && roomCards.length ? <RoomCards cards={roomCards} /> : null}
        {!inbound && content && !roomCards.length ? (
          <div className="flex flex-wrap items-center justify-end gap-1.5 px-1" aria-label="Catalogue content sent">
            {thumbs.slice(0, 6).map((url) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={url} src={url} alt="" className="size-10 rounded-md object-cover ring-1 ring-slate-200" />
            ))}
            {thumbs.length > 6 ? <span className="text-[11px] text-muted-foreground">+{thumbs.length - 6}</span> : null}
            {content.video ? (
              <a
                href={content.video.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] text-indigo-700"
              >
                <Video className="size-3" />
                Video
              </a>
            ) : null}
            {content.document ? (
              <a
                href={content.document.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] text-rose-700"
              >
                <FileText className="size-3" />
                {content.document.label}
              </a>
            ) : null}
          </div>
        ) : null}
        {!inbound && hasChoices ? (
          <div
            className="flex flex-wrap justify-end gap-1 px-1"
            aria-label={copy.conversation.choicesOffered}
          >
            {offered.map((option) => (
              <span
                key={option.id}
                className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
              >
                {option.title}
              </span>
            ))}
            {interactive?.cta ? (
              <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] text-sky-700">
                {interactive.cta.label}
              </span>
            ) : null}
          </div>
        ) : null}
        {inbound && choice && choice.title !== choice.value ? (
          <div className="px-1 text-[11px] text-muted-foreground">
            {copy.conversation.guestTapped(choice.title)}
          </div>
        ) : null}
        {delivery?.status === "failed" && delivery.errorTitle ? (
          <div className="px-1 text-right text-[11px] text-destructive">{delivery.errorTitle}</div>
        ) : null}
      </div>
    </div>
  );
}

type RoomCard = NonNullable<NonNullable<NonNullable<Message["payload"]>["content"]>["cards"]>[number];

/** Rooms under 5 left get an "Only N left" badge, as guests see it. */
const FEW_LEFT = 5;

/** Djubo photos are stored as tunnel links (for WhatsApp); a browser loads the original. */
function photoUrl(url: string): string {
  const match = /\/provider-photos\/([A-Za-z0-9_-]{8,1400})\.img$/.exec(url);
  if (!match) return url;
  try {
    const base64 = match[1].replace(/-/g, "+").replace(/_/g, "/");
    const original = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "="));
    return /^https:\/\/djubo-static\.s3\.amazonaws\.com\//.test(original) ? original : url;
  } catch {
    return url;
  }
}

function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString("en-IN")}`;
  }
}

/** The room options the guest was shown, as cards (read-only for staff). */
function RoomCards({ cards }: { cards: RoomCard[] }) {
  return (
    <div className="flex max-w-full gap-2 overflow-x-auto px-1 pb-1" aria-label="Room options sent">
      {cards.map((card) => {
        const room = card.room;
        const left = room?.roomsLeft;
        return (
          <div
            key={card.id}
            className="flex w-44 shrink-0 flex-col overflow-hidden rounded-xl border bg-white text-slate-900 shadow-xs"
          >
            {card.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl(card.imageUrl)} alt="" className="aspect-[16/10] w-full object-cover" loading="lazy" />
            ) : (
              <div className="aspect-[16/10] w-full bg-slate-100" />
            )}
            <div className="flex flex-1 flex-col gap-1 p-2.5">
              <div className="flex items-start justify-between gap-1.5">
                <p className="text-xs font-semibold leading-snug">{room?.name ?? card.title}</p>
                {left && left <= FEW_LEFT ? (
                  <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700">
                    Only {left} left
                  </span>
                ) : null}
              </div>
              {room?.mealPlan ? (
                <p className="flex items-start gap-1 text-[11px] text-slate-600">
                  <Utensils className="mt-px size-3 shrink-0" />
                  {room.mealPlan}
                </p>
              ) : null}
              <p className="mt-auto pt-0.5 text-[11px] text-slate-700">
                {room?.total ? (
                  <>
                    <span className="font-semibold">{money(room.total, room.currency)}</span> total
                    {room.nights ? ` · ${room.nights} night${room.nights === 1 ? "" : "s"}` : ""}
                  </>
                ) : room?.nightlyRate ? (
                  <>
                    <span className="font-semibold">{money(room.nightlyRate, room.currency)}</span> / night
                  </>
                ) : (
                  card.subtitle
                )}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

type BookingFormPayload = NonNullable<NonNullable<Message["payload"]>["form"]>;

/** A booking form the guest submitted, laid out for staff to read at a glance. */
function FormCard({ form, createdAt }: { form: BookingFormPayload; createdAt: string }) {
  const day = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  const ages = form.childAges.map((age) => (age === 0 ? "under 1" : String(age))).join(", ");
  const rows: Array<[string, string]> = [
    ["Stay", `${day(form.checkIn)} → ${day(form.checkOut)}`],
    [
      "Guests",
      `${form.adults} adult${form.adults === 1 ? "" : "s"}${
        form.children ? `, ${form.children} child${form.children === 1 ? "" : "ren"} (ages ${ages})` : ""
      }`,
    ],
    ["Rooms", String(form.rooms)],
    ["Name", form.guestName],
    ["Phone", form.phone],
    ["Email", form.email],
    ...(form.specialRequests ? ([["Requests", form.specialRequests]] as Array<[string, string]>) : []),
  ];
  return (
    <div className="w-72 max-w-full overflow-hidden rounded-2xl rounded-bl-md border border-indigo-100 bg-white shadow-xs">
      <div className="flex items-center gap-2 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-800">
        <CalendarCheck className="size-3.5" />
        Booking form
      </div>
      <dl className="space-y-1 px-3.5 py-2.5 text-xs">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[4.5rem_1fr] gap-2">
            <dt className="text-slate-500">{label}</dt>
            <dd className="break-words text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="px-3.5 pb-2 text-right text-[10px] text-muted-foreground">{messageTime(createdAt)}</div>
    </div>
  );
}

/** A WhatsApp call the AI answered: what came of it, and the transcript. */
function CallCard({ call, text, createdAt }: { call: CallEntry; text: string | null; createdAt: string }) {
  return (
    <div className="flex justify-start">
      <div className="w-full max-w-[75%] rounded-2xl rounded-bl-md border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-sm shadow-xs">
        <div className="flex items-center gap-2 font-medium text-emerald-900">
          <PhoneIncoming className="size-4" aria-hidden />
          {text?.replace(/^📞\s*/u, "") || "WhatsApp call"}
          <span className="ml-auto text-[10px] font-normal text-muted-foreground">{messageTime(createdAt)}</span>
        </div>
        <p className="mt-0.5 text-xs text-emerald-800/80">Answered by the AI assistant</p>
        {call.orderCode || call.handOff || call.productCodes.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
            {call.orderCode ? (
              <span className="rounded-full bg-white px-2 py-0.5 font-medium text-indigo-700 ring-1 ring-indigo-200">
                Order {call.orderCode}
              </span>
            ) : null}
            {call.handOff ? (
              <span className="rounded-full bg-white px-2 py-0.5 text-amber-800 ring-1 ring-amber-200">
                Needs you: {call.handOff}
              </span>
            ) : null}
            {call.productCodes.map((code) => (
              <span key={code} className="rounded-full bg-white px-2 py-0.5 text-slate-600 ring-1 ring-slate-200">
                {code}
              </span>
            ))}
          </div>
        ) : null}
        {call.transcript.length ? (
          <details className="group mt-2">
            <summary className="cursor-pointer text-xs font-medium text-emerald-800 select-none">
              <span className="group-open:hidden">Show transcript ({call.transcript.length} lines)</span>
              <span className="hidden group-open:inline">Hide transcript</span>
            </summary>
            <ol className="mt-2 space-y-1.5 border-t border-emerald-200/70 pt-2">
              {call.transcript.map((line, index) => (
                <li key={index} className="leading-relaxed">
                  <span
                    className={cn(
                      "mr-1.5 text-[11px] font-semibold uppercase tracking-wide",
                      line.who === "caller" ? "text-slate-500" : "text-emerald-700",
                    )}
                  >
                    {line.who === "caller" ? "Caller" : "AI"}
                  </span>
                  <span className="text-slate-800">{line.text}</span>
                </li>
              ))}
            </ol>
          </details>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">No transcript.</p>
        )}
      </div>
    </div>
  );
}
