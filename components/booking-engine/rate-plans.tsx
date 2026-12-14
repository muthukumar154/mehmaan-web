"use client";

import { Loader2, Pencil, Plus, ReceiptIndianRupee, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Field, ToggleRow } from "@/components/admin/form";
import { EmptyState, Panel, Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  MEAL_PLANS,
  WEEKDAYS,
  formatPaise,
  paiseToRupees,
  rupeesToPaise,
  useBookingEngineActions,
  type BookingEngineView,
  type Cancellation,
  type CancellationTier,
  type MealPlan,
  type RatePlanInput,
  type RatePlanView,
  type RoomTypeView,
} from "@/lib/booking-engine";
import { cn } from "@/lib/utils";
import { NumberInput, RupeeInput } from "./manager";

type Editing = { roomType: RoomTypeView; plan: RatePlanView | null } | null;

export function describeCancellation(c: Cancellation): string {
  if (c.nonRefundable) return "Non-refundable";
  if (!c.tiers.length) return "Free cancellation";
  const loosest = [...c.tiers].sort((a, b) => b.daysBefore - a.daysBefore)[0];
  return `Free until ${loosest.daysBefore} day${loosest.daysBefore === 1 ? "" : "s"} before`;
}

export function RatePlansSection({ slug, view }: { slug: string; view: BookingEngineView }) {
  const [editing, setEditing] = useState<Editing>(null);

  if (view.roomTypes.length === 0) {
    return (
      <Panel>
        <div className="p-8">
          <EmptyState icon={ReceiptIndianRupee} title="Add a room type first" description="Rate plans belong to a room type." />
        </div>
      </Panel>
    );
  }

  return (
    <div className="space-y-5">
      {view.roomTypes.map((roomType) => {
        const plans = view.ratePlans.filter((p) => p.roomTypeId === roomType.id);
        return (
          <Panel
            key={roomType.id}
            title={roomType.name}
            description={`Base occupancy ${roomType.baseOccupancy} · up to ${roomType.maxOccupancy} guests`}
            action={
              plans.length < view.limits.ratePlansPerRoomType ? (
                <Button size="sm" variant="outline" onClick={() => setEditing({ roomType, plan: null })}>
                  <Plus className="size-4" />
                  Add rate plan
                </Button>
              ) : null
            }
          >
            {plans.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-500">No rate plans yet, so guests can&apos;t book this room.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {plans.map((plan) => (
                  <li key={plan.id} className="flex items-center gap-4 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                        {plan.name}
                        <Pill tone="indigo">{MEAL_PLANS.find((m) => m.value === plan.mealPlan)?.label ?? plan.mealPlan}</Pill>
                        {!plan.active ? <Pill>Off</Pill> : null}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatPaise(plan.basePrice)}/night
                        {plan.weekendPrice != null
                          ? ` · ${formatPaise(plan.weekendPrice)} on ${plan.weekendDays.map((d) => WEEKDAYS[d]).join(", ")} nights`
                          : ""}
                        {plan.extraAdultPrice ? ` · extra adult ${formatPaise(plan.extraAdultPrice)}` : ""}
                        {plan.childPrice ? ` · child ${formatPaise(plan.childPrice)}` : ""} · {describeCancellation(plan.cancellation)}
                      </p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setEditing({ roomType, plan })}>
                      <Pencil className="size-3.5" />
                      Edit
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        );
      })}
      <p className="text-xs text-slate-500">
        Prices are per room per night, before GST. GST is added for the guest by the night&apos;s price (5% up to ₹7,500,
        18% above).
      </p>

      <RatePlanSheet
        key={editing ? (editing.plan?.id ?? `new-${editing.roomType.id}`) : "closed"}
        slug={slug}
        editing={editing}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

interface Draft {
  name: string;
  mealPlan: MealPlan;
  basePrice: string;
  weekendPrice: string;
  weekendDays: number[];
  extraAdultPrice: string;
  childPrice: string;
  cancellation: Cancellation;
  active: boolean;
}

function toDraft(plan: RatePlanView | null): Draft {
  return plan
    ? {
        name: plan.name,
        mealPlan: plan.mealPlan,
        basePrice: paiseToRupees(plan.basePrice),
        weekendPrice: paiseToRupees(plan.weekendPrice),
        weekendDays: plan.weekendDays,
        extraAdultPrice: paiseToRupees(plan.extraAdultPrice),
        childPrice: paiseToRupees(plan.childPrice),
        cancellation: plan.cancellation,
        active: plan.active,
      }
    : {
        name: "Best available rate",
        mealPlan: "CP",
        basePrice: "",
        weekendPrice: "",
        weekendDays: [5, 6],
        extraAdultPrice: "",
        childPrice: "",
        cancellation: { nonRefundable: false, tiers: [{ daysBefore: 2, chargeType: "nights", value: 1 }] },
        active: true,
      };
}

function RatePlanSheet({ slug, editing, onClose }: { slug: string; editing: Editing; onClose: () => void }) {
  const actions = useBookingEngineActions(slug);
  const plan = editing?.plan ?? null;
  const [draft, setDraft] = useState<Draft>(() => toDraft(plan));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const saving = actions.createRatePlan.isPending || actions.updateRatePlan.isPending;
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  function setTiers(tiers: CancellationTier[]) {
    set("cancellation", { ...draft.cancellation, tiers });
  }

  function save() {
    if (!editing) return;
    const basePrice = rupeesToPaise(draft.basePrice);
    if (basePrice == null || basePrice < 100) return toast.error("Enter the nightly price.");
    const weekendPrice = draft.weekendPrice.trim() ? rupeesToPaise(draft.weekendPrice) : null;
    if (draft.weekendPrice.trim() && weekendPrice == null) return toast.error("The weekend price isn't a number.");
    const payload: RatePlanInput = {
      roomTypeId: editing.roomType.id,
      name: draft.name.trim(),
      mealPlan: draft.mealPlan,
      basePrice,
      weekendPrice,
      weekendDays: draft.weekendDays,
      extraAdultPrice: rupeesToPaise(draft.extraAdultPrice) ?? 0,
      childPrice: rupeesToPaise(draft.childPrice) ?? 0,
      cancellation: draft.cancellation,
      active: draft.active,
    };
    const done = {
      onSuccess: () => {
        toast.success(plan ? "Rate plan saved" : "Rate plan added");
        onClose();
      },
      onError: (error: Error) => toast.error(error.message),
    };
    if (plan) actions.updateRatePlan.mutate({ id: plan.id, patch: payload }, done);
    else actions.createRatePlan.mutate(payload, done);
  }

  function remove() {
    if (!plan) return;
    actions.deleteRatePlan.mutate(plan.id, {
      onSuccess: () => {
        toast.success("Rate plan deleted");
        onClose();
      },
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <Sheet open={editing !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-xl">
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle className="text-lg">{plan ? `Edit ${plan.name}` : "Add rate plan"}</SheetTitle>
          <SheetDescription>{editing?.roomType.name}. Prices are per room per night, before GST.</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <Field label="Name" hint="Guests see this, e.g. “Best available rate” or “Non-refundable saver”.">
            <input className="field" maxLength={60} value={draft.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Meals included">
            <select className="field" value={draft.mealPlan} onChange={(e) => set("mealPlan", e.target.value as MealPlan)}>
              {MEAL_PLANS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Price per night">
              <RupeeInput value={draft.basePrice} onChange={(v) => set("basePrice", v)} placeholder="4500" />
            </Field>
            <Field label="Weekend price per night" hint="Optional. Leave empty to use the same price.">
              <RupeeInput value={draft.weekendPrice} onChange={(v) => set("weekendPrice", v)} />
            </Field>
          </div>
          {draft.weekendPrice.trim() ? (
            <Field label="Weekend nights" hint="The night of the stay, e.g. Friday and Saturday nights.">
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((label, day) => {
                  const on = draft.weekendDays.includes(day);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() =>
                        set("weekendDays", on ? draft.weekendDays.filter((d) => d !== day) : [...draft.weekendDays, day].sort())
                      }
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-xs font-medium ring-1 transition",
                        on ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-600 ring-slate-200 hover:ring-slate-300",
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </Field>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Extra adult per night" hint="For each adult above the guests included in the price.">
              <RupeeInput value={draft.extraAdultPrice} onChange={(v) => set("extraAdultPrice", v)} placeholder="0" />
            </Field>
            <Field label="Child per night" hint="For each child in the paying age band (Booking settings).">
              <RupeeInput value={draft.childPrice} onChange={(v) => set("childPrice", v)} placeholder="0" />
            </Field>
          </div>

          <section className="space-y-3 rounded-xl border border-slate-200 p-4">
            <p className="text-sm font-medium text-slate-700">Cancellation</p>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="accent-indigo-600"
                checked={draft.cancellation.nonRefundable}
                onChange={(e) => set("cancellation", { ...draft.cancellation, nonRefundable: e.target.checked })}
              />
              Non-refundable (the full stay is charged whenever the guest cancels)
            </label>
            {!draft.cancellation.nonRefundable ? (
              <>
                {draft.cancellation.tiers.length === 0 ? (
                  <p className="text-xs text-slate-500">Free cancellation until check-in.</p>
                ) : (
                  <ul className="space-y-2">
                    {draft.cancellation.tiers.map((tier, index) => (
                      <li key={index} className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                        <span>Cancelling less than</span>
                        <NumberInput
                          className="h-8! w-16!"
                          value={tier.daysBefore}
                          min={1}
                          max={365}
                          onChange={(v) => setTiers(draft.cancellation.tiers.map((t, i) => (i === index ? { ...t, daysBefore: v } : t)))}
                        />
                        <span>days before check-in costs</span>
                        <NumberInput
                          className="h-8! w-16!"
                          value={tier.value}
                          min={1}
                          max={tier.chargeType === "percent" ? 100 : 30}
                          onChange={(v) => setTiers(draft.cancellation.tiers.map((t, i) => (i === index ? { ...t, value: v } : t)))}
                        />
                        <select
                          className="field h-8! w-auto!"
                          value={tier.chargeType}
                          onChange={(e) =>
                            setTiers(
                              draft.cancellation.tiers.map((t, i) =>
                                i === index ? { ...t, chargeType: e.target.value as CancellationTier["chargeType"] } : t,
                              ),
                            )
                          }
                        >
                          <option value="percent">% of the stay</option>
                          <option value="nights">night(s)</option>
                        </select>
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          aria-label="Remove rule"
                          onClick={() => setTiers(draft.cancellation.tiers.filter((_, i) => i !== index))}
                        >
                          <X />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                {draft.cancellation.tiers.length < 5 ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setTiers([...draft.cancellation.tiers, { daysBefore: 7, chargeType: "percent", value: 50 }])}
                  >
                    <Plus className="size-3.5" />
                    Add a rule
                  </Button>
                ) : null}
              </>
            ) : null}
          </section>

          <div className="rounded-xl border border-slate-200">
            <ToggleRow
              title="Bookable"
              description="Off: guests don't see this plan. Existing bookings stay."
              checked={draft.active}
              onChange={(v) => set("active", v)}
            />
          </div>

          {plan ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
              {confirmDelete ? (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="flex-1 text-sm text-rose-900">Delete {plan.name} and its date prices?</p>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                    Keep it
                  </Button>
                  <Button variant="destructive" size="sm" onClick={remove} disabled={actions.deleteRatePlan.isPending}>
                    Delete
                  </Button>
                </div>
              ) : (
                <Button variant="ghost" size="sm" className="text-rose-700" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="size-3.5" />
                  Delete rate plan
                </Button>
              )}
            </div>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 border-t bg-slate-50/60 px-6 py-4">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || draft.name.trim().length < 2}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {plan ? "Save changes" : "Add rate plan"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
