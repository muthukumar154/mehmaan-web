"use client";

import { CheckCircle2, Clock, Loader2, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import { useParams } from "next/navigation";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { BookingForm } from "@/components/booking/booking-form";
import { InstagramLogo, WhatsAppLogo } from "@/components/brand/channel-logos";
import { apiFieldErrors, type BookingFormErrors, type BookingFormPayload } from "@/lib/booking";

interface BookingLinkInfo {
  hotel: { name: string; agentName: string; city: string | null };
  channel: "whatsapp" | "instagram" | string;
  minCheckIn: string;
  backUrl: string | null;
  submitted: boolean;
}

type LoadState =
  | { status: "loading" }
  | { status: "ready"; info: BookingLinkInfo }
  | { status: "expired" }
  | { status: "invalid" }
  | { status: "error" };

/**
 * Same-origin on purpose: the guest's phone opens this page on the public
 * domain (ngrok in dev), where the API answers /api too. A localhost API URL
 * would be unreachable from the phone.
 */
const endpoint = (token: string) => `/api/public/book/${encodeURIComponent(token)}`;

export function BookingPage() {
  use(browser());
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [done, setDone] = useState<{ backUrl: string | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(endpoint(token), { cache: "no-store" })
      .then(async (response) => {
        if (cancelled) return;
        if (response.status === 410) return setState({ status: "expired" });
        if (response.status === 404) return setState({ status: "invalid" });
        if (!response.ok) return setState({ status: "error" });
        setState({ status: "ready", info: (await response.json()) as BookingLinkInfo });
      })
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function submit(payload: BookingFormPayload): Promise<BookingFormErrors | null> {
    try {
      const response = await fetch(endpoint(token), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 410) {
        setState({ status: "expired" });
        return null;
      }
      const body = (await response.json().catch(() => null)) as
        | { backUrl?: string | null; message?: string | { message?: string } }
        | null;
      if (!response.ok) {
        const fields = apiFieldErrors(body);
        if (Object.keys(fields).length) return fields;
        return { form: "Something went wrong. Please try again." };
      }
      setDone({ backUrl: body?.backUrl ?? null });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return null;
    } catch {
      return { form: "No connection. Check your internet and try again." };
    }
  }

  const info = state.status === "ready" ? state.info : null;

  return (
    <main className="min-h-dvh bg-canvas">
      <header className="relative overflow-hidden bg-night px-5 pb-16 pt-6 text-white">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-60 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
        <div className="relative mx-auto max-w-xl">
          <div className="flex items-center gap-2 text-xs font-medium text-indigo-100/80">
            {info?.channel === "instagram" ? (
              <InstagramLogo className="size-4" />
            ) : (
              <WhatsAppLogo className="size-4" />
            )}
            Booking request
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            {info ? info.hotel.name : <span className="inline-block h-8 w-48 animate-pulse rounded-lg bg-white/10" />}
          </h1>
          {info?.hotel.city ? (
            <p className="mt-1 flex items-center gap-1 text-sm text-indigo-100/70">
              <MapPin className="size-3.5" />
              {info.hotel.city}
            </p>
          ) : null}
        </div>
      </header>

      <div className="relative mx-auto -mt-10 max-w-xl px-4 pb-12">
        <div className="animate-rise rounded-3xl border border-slate-200/70 bg-white p-5 shadow-lift sm:p-8">
          {state.status === "loading" ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <Loader2 className="size-4 animate-spin" />
              Loading the booking form…
            </div>
          ) : state.status === "expired" ? (
            <Notice
              icon={<Clock className="size-6 text-amber-600" />}
              tone="bg-amber-50"
              title="This link has expired"
              body="Booking links work for 24 hours. Tap “Book a room” in the chat again to get a new one."
            />
          ) : state.status === "invalid" ? (
            <Notice
              icon={<ShieldCheck className="size-6 text-slate-500" />}
              tone="bg-slate-100"
              title="This link is not valid"
              body="Open the booking form from the button in your chat with the hotel."
            />
          ) : state.status === "error" ? (
            <Notice
              icon={<ShieldCheck className="size-6 text-rose-500" />}
              tone="bg-rose-50"
              title="We couldn't load the form"
              body="Check your connection and refresh the page."
            />
          ) : done ? (
            <Success channel={info?.channel ?? "whatsapp"} backUrl={done.backUrl} agentName={info?.hotel.agentName} />
          ) : info ? (
            <>
              <div className="mb-6">
                <h2 className="text-lg font-semibold text-[#1E1B4B]">Share your stay details</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {info.submitted
                    ? "You already sent this form. Sending it again updates your request."
                    : `${info.hotel.agentName} will reply in your chat with availability.`}
                </p>
              </div>
              <BookingForm minCheckIn={info.minCheckIn} onSubmit={submit} />
            </>
          ) : null}
        </div>
        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-400">
          <ShieldCheck className="size-3.5" />
          Your details go only to {info?.hotel.name ?? "the hotel"}.
        </p>
      </div>
    </main>
  );
}

function Success({
  channel,
  backUrl,
  agentName,
}: {
  channel: string;
  backUrl: string | null;
  agentName?: string;
}) {
  const instagram = channel === "instagram";
  return (
    <div className="py-6 text-center">
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-50">
        <CheckCircle2 className="size-9 text-emerald-600" />
      </div>
      <h2 className="mt-5 text-xl font-semibold text-[#1E1B4B]">Thanks! Your details are in.</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
        {agentName ?? "The hotel"} is checking availability and will reply in your{" "}
        {instagram ? "Instagram" : "WhatsApp"} chat in a moment.
      </p>
      {backUrl ? (
        <a
          href={backUrl}
          className="mt-7 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#1E1B4B] px-6 text-sm font-semibold text-white shadow-lift transition hover:opacity-95"
        >
          {instagram ? <InstagramLogo className="size-5" /> : <WhatsAppLogo className="size-5" />}
          Back to {instagram ? "Instagram" : "WhatsApp"}
        </a>
      ) : (
        <p className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs text-slate-600">
          <MessageCircle className="size-3.5" />
          You can close this page and go back to the chat.
        </p>
      )}
    </div>
  );
}

function Notice({
  icon,
  tone,
  title,
  body,
}: {
  icon: React.ReactNode;
  tone: string;
  title: string;
  body: string;
}) {
  return (
    <div className="py-10 text-center">
      <div className={`mx-auto grid size-14 place-items-center rounded-full ${tone}`}>{icon}</div>
      <h2 className="mt-4 text-lg font-semibold text-[#1E1B4B]">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500">{body}</p>
    </div>
  );
}
