"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Field, SaveBar, ToggleRow } from "@/components/admin/form";
import { Panel } from "@/components/shell/page";
import { useBookingEngineActions, type BookingPolicy } from "@/lib/booking-engine";
import { NumberInput } from "./manager";

export function SettingsSection({
  slug,
  policy,
  platformAdmin,
}: {
  slug: string;
  policy: BookingPolicy;
  platformAdmin: boolean;
}) {
  const { updatePolicy } = useBookingEngineActions(slug);
  const [form, setForm] = useState(policy);
  const dirty = JSON.stringify(form) !== JSON.stringify(policy);
  const set = <K extends keyof BookingPolicy>(key: K, value: BookingPolicy[K]) => setForm((f) => ({ ...f, [key]: value }));

  function save() {
    const { enabled, gstin, legalName, ...ownerFields } = form;
    const patch: Partial<BookingPolicy> = platformAdmin
      ? { ...ownerFields, enabled, gstin: gstin?.trim() || null, legalName: legalName?.trim() || null }
      : ownerFields;
    updatePolicy.mutate(patch, {
      onSuccess: () => toast.success("Booking settings saved"),
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <Panel title="Booking settings" description="How booking requests work for this hotel.">
      {platformAdmin ? (
        <div className="border-b border-slate-100">
          <ToggleRow
            title="Accept booking requests"
            description="Guests can request rooms online. Needs at least one bookable room type with a rate plan."
            checked={form.enabled}
            onChange={(v) => set("enabled", v)}
          />
        </div>
      ) : null}

      <div className="grid gap-5 p-5 sm:grid-cols-2">
        <Field
          label="Hold time for requests (hours)"
          hint="Rooms are held while you decide. If nobody accepts or rejects in time, the request expires and the rooms are released."
        >
          <NumberInput value={form.holdHours} min={2} max={72} onChange={(v) => set("holdHours", v)} />
        </Field>
        <Field label="Most rooms per request">
          <NumberInput value={form.maxRoomsPerBooking} min={1} max={4} onChange={(v) => set("maxRoomsPerBooking", v)} />
        </Field>
        <Field label="Check-in time">
          <input className="field" type="time" value={form.checkInTime} onChange={(e) => set("checkInTime", e.target.value)} />
        </Field>
        <Field label="Check-out time">
          <input className="field" type="time" value={form.checkOutTime} onChange={(e) => set("checkOutTime", e.target.value)} />
        </Field>
        <Field label="Children stay free under age" hint="e.g. 6: children aged 0–5 stay free.">
          <NumberInput
            value={form.child.freeUnderAge}
            min={0}
            max={17}
            onChange={(v) => set("child", { ...form.child, freeUnderAge: v })}
          />
        </Field>
        <Field label="Child rate up to age" hint="Older children are charged as adults.">
          <NumberInput
            value={form.child.childMaxAge}
            min={0}
            max={17}
            onChange={(v) => set("child", { ...form.child, childMaxAge: v })}
          />
        </Field>
        <Field label="Longest stay (nights)">
          <NumberInput value={form.maxNights} min={1} max={60} onChange={(v) => set("maxNights", v)} />
        </Field>
        <Field label="How far ahead guests can book (days)">
          <NumberInput value={form.bookingWindowDays} min={30} max={730} onChange={(v) => set("bookingWindowDays", v)} />
        </Field>
      </div>

      <div className="grid gap-5 border-t border-slate-100 p-5 sm:grid-cols-2">
        <Field label="GSTIN" hint={platformAdmin ? "Shown on booking confirmations." : "Set by Mehmaan. Contact us to change it."}>
          <input
            className="field font-mono uppercase"
            maxLength={15}
            value={form.gstin ?? ""}
            disabled={!platformAdmin}
            onChange={(e) => set("gstin", e.target.value)}
            placeholder="22AAAAA0000A1Z5"
          />
        </Field>
        <Field label="Registered business name" hint="As on the GST registration.">
          <input
            className="field"
            maxLength={120}
            value={form.legalName ?? ""}
            disabled={!platformAdmin}
            onChange={(e) => set("legalName", e.target.value)}
          />
        </Field>
      </div>

      <SaveBar dirty={dirty} saving={updatePolicy.isPending} onSave={save} onReset={() => setForm(policy)} />
    </Panel>
  );
}
