"use client";

import { CheckCircle2, Info, Loader2, Search, ShieldAlert, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BookingEngineManager } from "@/components/booking-engine/manager";
import { Panel } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { testDjubo, useConfigActions, type DjuboTestResult, type HotelConfig } from "@/lib/admin";
import { Field, SaveBar, ToggleRow } from "../form";
import { SecretRow } from "../secret-row";

const PROVIDERS = [
  { value: "none", label: "None — enquiry only", hint: "The assistant records stay requests; staff confirm availability and rates." },
  { value: "djubo", label: "Djubo", hint: "Live availability and nightly rates from Djubo (read-only quoting)." },
  {
    value: "direct",
    label: "Mehmaan booking engine",
    hint: "Our own rooms, rates and availability (set up below). Guests send booking requests; the hotel accepts them.",
  },
];

export function BookingTab({ slug, config }: { slug: string; config: HotelConfig }) {
  const { booking: save } = useConfigActions(slug);
  const initial = {
    type: config.booking.type,
    defaultRoomId: config.booking.defaultRoomId ?? "",
    showPrices: config.booking.showPrices,
  };
  const [form, setForm] = useState(initial);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const djubo = form.type === "djubo";
  const direct = form.type === "direct";
  const djuboSecrets = config.secrets.filter((secret) => secret.key.startsWith("djubo."));
  const djuboReady = djuboSecrets.every((secret) => secret.configured && !secret.unreadable);

  function submit() {
    save.mutate(
      { type: form.type, defaultRoomId: form.defaultRoomId.trim() || null, showPrices: form.showPrices },
      {
        onSuccess: () => toast.success("Booking settings saved"),
        onError: (error) => toast.error(error.message),
      },
    );
  }

  return (
    <div className="space-y-6">
      <Panel title="Booking provider" description="Where availability and rates come from for this hotel.">
        <div className="space-y-5 p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            {PROVIDERS.map((provider) => (
              <label
                key={provider.value}
                className={
                  form.type === provider.value
                    ? "cursor-pointer rounded-xl border border-indigo-300 bg-indigo-50/60 p-4 ring-2 ring-indigo-100"
                    : "cursor-pointer rounded-xl border border-slate-200 p-4 transition hover:border-slate-300"
                }
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="provider"
                    className="accent-indigo-600"
                    checked={form.type === provider.value}
                    onChange={() => setForm({ ...form, type: provider.value })}
                  />
                  <span className="text-sm font-medium text-slate-900">{provider.label}</span>
                </span>
                <span className="mt-1 block pl-5 text-xs text-slate-500">{provider.hint}</span>
              </label>
            ))}
          </div>
          {direct ? null : (
            <Field label="Default room id" hint="Provider room used when the guest doesn't name one. Optional.">
              <input
                className="field max-w-sm font-mono text-xs"
                value={form.defaultRoomId}
                onChange={(event) => setForm({ ...form, defaultRoomId: event.target.value })}
                placeholder="e.g. DLX-KING"
              />
            </Field>
          )}
        </div>
        <div className="border-t border-slate-100">
          <ToggleRow
            title="Share room prices"
            description="Let the assistant state nightly rates (from a live quote or the knowledge base). Off: it confirms availability and staff share the rate."
            checked={form.showPrices}
            onChange={(showPrices) => setForm({ ...form, showPrices })}
          />
        </div>
        <SaveBar dirty={dirty} saving={save.isPending} onSave={submit} onReset={() => setForm(initial)} />
      </Panel>

      {direct ? (
        <section className="space-y-3">
          <div>
            <h2 className="text-[15px] font-semibold text-slate-900">Rooms &amp; rates</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Room types, rate plans, prices, availability and booking settings for the Mehmaan booking engine.
            </p>
          </div>
          <BookingEngineManager slug={slug} platformAdmin />
        </section>
      ) : null}

      {!direct && (djubo || djuboSecrets.some((secret) => secret.configured)) ? (
        <Panel title="Djubo credentials" description="Encrypted at rest. Revealing a value needs your password and is logged.">
          {!config.booking.djuboAvailable ? (
            <Notice>
              Live Djubo quotes are not switched on in this deployment yet (the API client is pending). Credentials can be
              stored now; the hotel stays enquiry-only until the client ships.
            </Notice>
          ) : !djuboReady ? (
            <Notice>Add the Djubo token, the partner hotel code and the TripAdvisor hotel id to start quoting.</Notice>
          ) : null}
          {!config.encryptionConfigured ? <EncryptionWarning /> : null}
          <div className="divide-y divide-slate-100">
            {djuboSecrets.map((secret) => (
              <SecretRow key={secret.key} slug={slug} status={secret} />
            ))}
          </div>
        </Panel>
      ) : null}

      {!direct && djuboReady && config.booking.djuboAvailable ? <DjuboTest slug={slug} /> : null}
    </div>
  );
}

function plusDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

/** One live availability call with the saved credentials; shows the parsed rooms or Djubo's error. */
function DjuboTest({ slug }: { slug: string }) {
  const [form, setForm] = useState({ checkIn: plusDays(14), checkOut: plusDays(16), adults: 2, children: 0, rooms: 1 });
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<DjuboTestResult | null>(null);

  async function run() {
    setPending(true);
    try {
      setResult(await testDjubo(slug, form));
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  const number = (key: "adults" | "children" | "rooms", min: number) => (
    <input
      className="field"
      type="number"
      min={min}
      value={form[key]}
      onChange={(event) => setForm({ ...form, [key]: Math.max(min, Number(event.target.value) || min) })}
    />
  );

  return (
    <Panel title="Test Djubo" description="Checks live availability with the saved credentials. Nothing is booked and nothing about a guest is stored.">
      <div className="grid gap-4 p-5 sm:grid-cols-5">
        <Field label="Check-in">
          <input className="field" type="date" value={form.checkIn} onChange={(event) => setForm({ ...form, checkIn: event.target.value })} />
        </Field>
        <Field label="Check-out">
          <input className="field" type="date" value={form.checkOut} onChange={(event) => setForm({ ...form, checkOut: event.target.value })} />
        </Field>
        <Field label="Adults">{number("adults", 1)}</Field>
        <Field label="Children">{number("children", 0)}</Field>
        <Field label="Rooms">{number("rooms", 1)}</Field>
      </div>
      <div className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-5 py-3">
        <Button onClick={() => void run()} disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
          Check availability
        </Button>
      </div>
      {result ? (
        <div className="border-t border-slate-100">
          <p className={`flex items-center gap-2 px-5 py-3 text-sm ${result.ok ? "text-emerald-700" : "text-rose-700"}`}>
            {result.ok ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
            {result.ok
              ? `${result.rooms.length} room${result.rooms.length === 1 ? "" : "s"} available (${result.rates} rates, ${result.ms} ms)`
              : result.errors[0] ?? `No rooms came back (HTTP ${result.status || "—"}, ${result.ms} ms).`}
          </p>
          {result.rooms.length ? (
            <ul className="divide-y divide-slate-100">
              {result.rooms.map((room) => (
                <li key={room.room} className="flex items-center gap-3 px-5 py-3">
                  {room.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={room.photo} alt="" className="size-12 rounded-lg object-cover ring-1 ring-slate-200" />
                  ) : (
                    <span className="grid size-12 place-items-center rounded-lg bg-amber-50 text-[10px] font-medium text-amber-700 ring-1 ring-amber-200">
                      No photo
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900">{room.room}</p>
                    <p className="text-xs text-slate-500">
                      {[room.ratePlan, `${room.photos} photo${room.photos === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums text-slate-900">
                      {room.currency} {room.nightlyRate.toLocaleString("en-IN")} <span className="text-xs font-normal text-slate-500">/ night</span>
                    </p>
                    {room.totalPrice ? (
                      <p className="text-xs tabular-nums text-slate-500">
                        {room.currency} {room.totalPrice.toLocaleString("en-IN")} total
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          {result.ok && result.errors.length ? (
            <p className="border-t border-slate-100 px-5 py-3 text-xs text-amber-700">Djubo also said: {result.errors.join("; ")}</p>
          ) : null}
        </div>
      ) : null}
    </Panel>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2.5 border-b border-slate-100 bg-amber-50/70 px-5 py-3 text-xs leading-relaxed text-amber-900">
      <Info className="mt-0.5 size-3.5 shrink-0" />
      <p>{children}</p>
    </div>
  );
}

export function EncryptionWarning() {
  return (
    <div className="flex gap-2.5 border-b border-slate-100 bg-rose-50 px-5 py-3 text-xs text-rose-800">
      <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
      <p>HOTEL_CONFIG_ENCRYPTION_KEY is not set on the API, so secrets cannot be stored.</p>
    </div>
  );
}
