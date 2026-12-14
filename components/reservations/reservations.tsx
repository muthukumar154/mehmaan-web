"use client";

import { BedDouble, CalendarClock, Check, MessageSquareText, Phone, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, PageBody, PageHeader, Panel, Pill } from "@/components/shell/page";
import { useHotel } from "@/components/shell/hotel-context";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { shortTime } from "@/lib/format";
import {
  dayLabel,
  money,
  nightsBetween,
  timeLeft,
  useDecideReservation,
  useReservation,
  useReservations,
  type GuestNotice,
  type Reservation,
  type ReservationAction,
  type ReservationStatus,
} from "@/lib/reservations";
import { cn } from "@/lib/utils";

const LABEL: Record<ReservationStatus, string> = {
  requested: "Waiting for you",
  confirmed: "Confirmed",
  rejected: "Rejected",
  expired: "Expired",
  cancelled_guest: "Cancelled by guest",
  cancelled_hotel: "Cancelled by hotel",
  no_show: "No-show",
  completed: "Completed",
};

const TONE: Record<ReservationStatus, "amber" | "emerald" | "rose" | "slate" | "indigo"> = {
  requested: "amber",
  confirmed: "emerald",
  rejected: "rose",
  expired: "slate",
  cancelled_guest: "slate",
  cancelled_hotel: "slate",
  no_show: "rose",
  completed: "indigo",
};

const TABS: Array<{ key: ReservationStatus | "all"; label: string }> = [
  { key: "requested", label: "Waiting for you" },
  { key: "confirmed", label: "Confirmed" },
  { key: "all", label: "All bookings" },
];

const NOTICE: Record<GuestNotice, string | null> = {
  sent: "The guest has been told on WhatsApp.",
  window_closed: "The guest's chat window has closed, so they were not messaged. Please call them.",
  no_chat: "This booking has no chat, so the guest was not messaged. Please call them.",
  none: null,
};

function guestsOf(r: Reservation): string {
  const adults = r.rooms.reduce((sum, room) => sum + room.adults, 0);
  const children = r.rooms.reduce((sum, room) => sum + room.children, 0);
  return [`${adults} adult${adults === 1 ? "" : "s"}`, children ? `${children} child${children === 1 ? "" : "ren"}` : null]
    .filter(Boolean)
    .join(", ");
}

function roomOf(r: Reservation): string {
  const first = r.rooms[0];
  if (!first) return "Room";
  return `${first.roomTypeName} · ${first.ratePlanName}${r.rooms.length > 1 ? ` × ${r.rooms.length}` : ""}`;
}

function phoneOf(r: Reservation): string {
  const digits = r.guest.phone.replace(/[^\d]/g, "");
  return digits ? `+${digits}` : r.guest.phone;
}

export function Reservations() {
  const { hotel } = useHotel();
  const [status, setStatus] = useState<ReservationStatus | "all">("requested");
  const [selected, setSelected] = useState<string | null>(null);
  const { data, isPending } = useReservations(hotel.slug, status);
  const counts = data?.byStatus ?? {};
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

  const list = data?.reservations ?? [];
  // Loaded on its own too, so the panel stays open after Accept or Reject
  // moves the booking out of the list being shown.
  const { data: picked } = useReservation(hotel.slug, selected);
  const current = list.find((r) => r.id === selected) ?? picked?.reservation ?? null;

  return (
    <PageBody>
      <PageHeader
        title="Bookings"
        description="Booking requests from guests. The room is held while you decide: accept to confirm the booking, or reject to free the room. Requests you don't answer in time expire on their own."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setStatus(tab.key);
              setSelected(null);
            }}
            className={cn(
              "rounded-2xl border p-4 text-left transition",
              status === tab.key
                ? "border-transparent bg-brand text-white shadow-lift"
                : "border-slate-200/70 bg-white shadow-soft hover:-translate-y-0.5",
            )}
          >
            <p className={cn("text-xs font-medium", status === tab.key ? "text-indigo-100" : "text-slate-500")}>
              {tab.label}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {tab.key === "all" ? total : (counts[tab.key] ?? 0)}
            </p>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <Panel>
          {isPending && !data ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-14 w-full" />
              ))}
            </div>
          ) : list.length ? (
            <ul className="divide-y divide-slate-100">
              {list.map((r) => {
                const left = r.status === "requested" ? timeLeft(r.holdExpiresAt) : null;
                return (
                  <li key={r.id}>
                    <button
                      onClick={() => setSelected(r.id)}
                      className={cn(
                        "flex w-full items-center gap-4 px-5 py-3.5 text-left transition hover:bg-slate-50/70",
                        selected === r.id && "bg-indigo-50/60",
                      )}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100">
                        <BedDouble className="size-4 text-indigo-500" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-900">
                          {r.guest.name} <span className="font-normal text-slate-400">· {r.code}</span>
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {roomOf(r)} · {dayLabel(r.checkIn)} → {dayLabel(r.checkOut)} · {guestsOf(r)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <Pill tone={TONE[r.status]}>{LABEL[r.status]}</Pill>
                        <p className="mt-1 text-xs tabular-nums text-slate-500">
                          {left ? `Expires ${left}` : money(r.total, r.currency)}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              icon={CalendarClock}
              title={status === "requested" ? "No requests waiting" : "No bookings here yet"}
              description={
                status === "requested"
                  ? "When a guest confirms a room in chat, the request shows up here and the room is held for them."
                  : undefined
              }
            />
          )}
        </Panel>

        {current ? (
          <Detail key={current.id} slug={hotel.slug} reservation={current} onClose={() => setSelected(null)} />
        ) : (
          <Panel className="hidden lg:block">
            <EmptyState icon={BedDouble} title="Pick a booking" description="Its details and actions show here." />
          </Panel>
        )}
      </div>
    </PageBody>
  );
}

function Detail({
  slug,
  reservation: r,
  onClose,
}: {
  slug: string;
  reservation: Reservation;
  onClose: () => void;
}) {
  const decide = useDecideReservation(slug);
  const { data } = useReservation(slug, r.id);
  const [note, setNote] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const nights = nightsBetween(r.checkIn, r.checkOut);
  const today = new Date().toISOString().slice(0, 10);

  const act = (action: ReservationAction, done: string) =>
    decide.mutate(
      { id: r.id, action, note },
      {
        onSuccess: ({ guestNotice }) => {
          const notice = NOTICE[guestNotice];
          toast.success(done, notice ? { description: notice } : undefined);
          setRejecting(false);
          setNote("");
        },
        onError: (error) => toast.error(error.message),
      },
    );

  const left = r.status === "requested" ? timeLeft(r.holdExpiresAt) : null;

  return (
    <Panel className="h-fit">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
        <div>
          <p className="text-xs font-medium text-slate-500">{r.code}</p>
          <p className="mt-0.5 text-lg font-semibold text-slate-900">{r.guest.name}</p>
          <div className="mt-1.5 flex items-center gap-2">
            <Pill tone={TONE[r.status]}>{LABEL[r.status]}</Pill>
            {left ? <span className="text-xs text-amber-700">Room held · expires {left}</span> : null}
          </div>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden">
          <X className="size-4" />
        </button>
      </div>

      <dl className="space-y-3 p-5 text-sm">
        <Row label="Stay">
          {dayLabel(r.checkIn)} → {dayLabel(r.checkOut)}
          <span className="text-slate-500">
            {" "}
            · {nights} night{nights === 1 ? "" : "s"}
          </span>
          <p className="text-xs text-slate-500">
            Check-in from {r.checkInTime}, check-out by {r.checkOutTime}
          </p>
        </Row>
        <Row label="Rooms">
          {r.rooms.map((room, index) => (
            <p key={index}>
              {room.roomTypeName} · {room.ratePlanName}
              <span className="text-slate-500">
                {" "}
                · {room.adults} adult{room.adults === 1 ? "" : "s"}
                {room.children
                  ? `, ${room.children} child${room.children === 1 ? "" : "ren"} (age ${room.childAges.join(", ")})`
                  : ""}
              </span>
            </p>
          ))}
        </Row>
        <Row label="Total">
          <span className="font-semibold">{money(r.total, r.currency)}</span>
          <span className="text-slate-500"> incl. GST {money(r.tax, r.currency)} · paid at the hotel</span>
        </Row>
        <Row label="Cancellation">
          {r.cancellation.nonRefundable
            ? "Non-refundable"
            : r.cancellation.tiers.length
              ? r.cancellation.tiers
                  .map(
                    (t) =>
                      `Less than ${t.daysBefore} day${t.daysBefore === 1 ? "" : "s"} before: ${
                        t.chargeType === "percent" ? `${t.value}%` : `${t.value} night${t.value === 1 ? "" : "s"}`
                      }`,
                  )
                  .join("; ")
              : "Free cancellation"}
        </Row>
        <Row label="Guest">
          <a href={`tel:${phoneOf(r)}`} className="inline-flex items-center gap-1.5 text-indigo-600 hover:underline">
            <Phone className="size-3.5" />
            {phoneOf(r)}
          </a>
          {r.guest.email ? <p className="text-xs text-slate-500">{r.guest.email}</p> : null}
          {r.conversationId ? (
            <Link
              href={`/inbox?c=${r.conversationId}`}
              className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:underline"
            >
              <MessageSquareText className="size-3.5" /> Open chat
            </Link>
          ) : null}
        </Row>
        {r.specialRequests ? <Row label="Requests">“{r.specialRequests}”</Row> : null}
        {r.decisionNote ? <Row label="Note">{r.decisionNote}</Row> : null}
        <Row label="Requested">{shortTime(r.createdAt)}</Row>
      </dl>

      {r.status === "requested" ? (
        <div className="space-y-3 border-t border-slate-100 p-5">
          {rejecting ? (
            <>
              <label className="block text-xs font-medium text-slate-600" htmlFor="reject-note">
                Reason for the guest (optional)
              </label>
              <textarea
                id="reject-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={500}
                rows={3}
                placeholder="e.g. We're fully booked that weekend, but have rooms from the 20th."
                className="field w-full resize-none py-2"
              />
              <div className="flex gap-2">
                <Button variant="destructive" disabled={decide.isPending} onClick={() => act("reject", "Request rejected")}>
                  Reject and free the room
                </Button>
                <Button variant="ghost" onClick={() => setRejecting(false)}>
                  Back
                </Button>
              </div>
            </>
          ) : (
            <div className="flex gap-2">
              <Button disabled={decide.isPending} onClick={() => act("accept", "Booking confirmed")} className="flex-1">
                <Check className="size-4" /> Accept booking
              </Button>
              <Button variant="outline" disabled={decide.isPending} onClick={() => setRejecting(true)}>
                Reject
              </Button>
            </div>
          )}
        </div>
      ) : r.status === "confirmed" ? (
        <div className="flex flex-wrap gap-2 border-t border-slate-100 p-5">
          {today >= r.checkIn ? (
            <>
              <Button variant="outline" disabled={decide.isPending} onClick={() => act("complete", "Marked completed")}>
                Mark completed
              </Button>
              <Button variant="outline" disabled={decide.isPending} onClick={() => act("no-show", "Marked no-show")}>
                Mark no-show
              </Button>
            </>
          ) : null}
          <Button variant="destructive" disabled={decide.isPending} onClick={() => act("cancel", "Booking cancelled")}>
            Cancel booking
          </Button>
        </div>
      ) : null}

      {data?.events.length ? (
        <div className="border-t border-slate-100 p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">History</p>
          <ol className="mt-2 space-y-1.5 text-xs text-slate-600">
            {data.events.map((event, index) => (
              <li key={index}>
                <span className="text-slate-400">{shortTime(event.at)}</span> · {LABEL[event.toStatus]}
                {event.actorType === "system" ? " (automatic)" : event.actorType === "guest" ? " (by guest)" : ""}
                {event.note ? ` — “${event.note}”` : ""}
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </Panel>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-slate-900">{children}</dd>
    </div>
  );
}
