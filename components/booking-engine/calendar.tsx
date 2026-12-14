"use client";

import { CalendarDays, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Fragment, useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/admin/form";
import { EmptyState, Panel } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  WEEKDAYS,
  addDays,
  formatPaise,
  isWeekend,
  rupeesToPaise,
  shortDate,
  shortWeekday,
  useBookingCalendar,
  useBookingEngineActions,
  type BookingEngineView,
} from "@/lib/booking-engine";
import { cn } from "@/lib/utils";
import { NumberInput, RupeeInput } from "./manager";

const WINDOW = 14;

export function CalendarSection({ slug, view }: { slug: string; view: BookingEngineView }) {
  const [from, setFrom] = useState(view.today);
  const to = addDays(from, WINDOW - 1);
  const { data, isPending, isFetching, error } = useBookingCalendar(slug, from, to);

  if (view.roomTypes.length === 0) {
    return (
      <Panel>
        <div className="p-8">
          <EmptyState icon={CalendarDays} title="Add a room type first" description="Prices and availability are set per room type." />
        </div>
      </Panel>
    );
  }

  return (
    <div className="space-y-5">
      <Panel
        title="Prices & availability"
        description="Rooms free each night (free / total) and the price of each rate plan. Changes apply to new bookings only."
        action={
          <div className="flex items-center gap-1">
            {isFetching ? <Loader2 className="mr-1 size-4 animate-spin text-slate-400" /> : null}
            <Button size="icon-sm" variant="outline" aria-label="Earlier" disabled={from <= view.today} onClick={() => setFrom(addDays(from, -WINDOW))}>
              <ChevronLeft />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setFrom(view.today)}>
              Today
            </Button>
            <Button size="icon-sm" variant="outline" aria-label="Later" onClick={() => setFrom(addDays(from, WINDOW))}>
              <ChevronRight />
            </Button>
          </div>
        }
      >
        {isPending ? (
          <Skeleton className="m-5 h-64 rounded-xl" />
        ) : !data ? (
          <p className="p-5 text-sm text-rose-700">{error?.message ?? "Couldn't load the calendar."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 min-w-44 bg-white px-4 py-2 text-left font-medium text-slate-500" />
                  {data.dates.map((date) => (
                    <th
                      key={date}
                      className={cn(
                        "min-w-16 px-1 py-2 text-center font-medium",
                        isWeekend(date) ? "bg-indigo-50/60 text-indigo-700" : "text-slate-500",
                      )}
                    >
                      <span className="block text-[10px] uppercase tracking-wide">{shortWeekday(date)}</span>
                      {shortDate(date)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.roomTypes.map((roomType) => (
                  <Fragment key={roomType.id}>
                    <tr className="border-t border-slate-200 bg-slate-50/70">
                      <th className="sticky left-0 z-10 bg-slate-50 px-4 py-2 text-left text-[13px] font-semibold text-slate-800">
                        {roomType.name}
                        {!roomType.active ? <span className="ml-1 font-normal text-slate-400">(off)</span> : null}
                      </th>
                      {roomType.days.map((day) => (
                        <td
                          key={day.date}
                          title={`${day.available} free · ${day.booked} booked · ${day.held} requested · ${day.blocked} blocked · ${day.total} total`}
                          className={cn(
                            "px-1 py-2 text-center font-semibold tabular-nums",
                            day.available === 0 ? "bg-rose-50 text-rose-700" : "text-emerald-700",
                          )}
                        >
                          {day.available}/{day.total}
                          {day.blocked ? <span className="block text-[10px] font-normal text-slate-500">{day.blocked} blocked</span> : null}
                        </td>
                      ))}
                    </tr>
                    {data.ratePlans
                      .filter((plan) => plan.roomTypeId === roomType.id)
                      .map((plan) => (
                        <tr key={plan.id} className="border-t border-slate-100">
                          <th className="sticky left-0 z-10 bg-white px-4 py-2 pl-7 text-left font-normal text-slate-600">
                            {plan.name}
                            {!plan.active ? <span className="ml-1 text-slate-400">(off)</span> : null}
                          </th>
                          {plan.days.map((day) => (
                            <td
                              key={day.date}
                              className={cn(
                                "px-1 py-2 text-center tabular-nums",
                                day.closed
                                  ? "bg-slate-100 text-slate-400 line-through"
                                  : day.overridden
                                    ? "font-medium text-indigo-700"
                                    : "text-slate-700",
                              )}
                            >
                              {formatPaise(day.price)}
                            </td>
                          ))}
                        </tr>
                      ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
            <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-500">
              <span className="font-medium text-indigo-700">Blue</span> prices are set for that date;{" "}
              <span className="text-slate-400 line-through">struck</span> means closed to bookings. Hover a room count for
              details.
            </p>
          </div>
        )}
      </Panel>

      <BulkEdit slug={slug} view={view} />
    </div>
  );
}

type Kind = "price" | "close" | "open" | "reset" | "block";

const KINDS: Array<{ value: Kind; label: string }> = [
  { value: "price", label: "Set a price" },
  { value: "reset", label: "Back to the plan's price" },
  { value: "close", label: "Close to bookings" },
  { value: "open", label: "Open for bookings" },
  { value: "block", label: "Block rooms" },
];

function BulkEdit({ slug, view }: { slug: string; view: BookingEngineView }) {
  const actions = useBookingEngineActions(slug);
  const [kind, setKind] = useState<Kind>("price");
  const [from, setFrom] = useState(view.today);
  const [to, setTo] = useState(addDays(view.today, 6));
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [planIds, setPlanIds] = useState<string[]>([]);
  const [roomTypeId, setRoomTypeId] = useState(view.roomTypes[0]?.id ?? "");
  const [price, setPrice] = useState("");
  const [blocked, setBlocked] = useState(1);
  const pending = actions.editRates.isPending || actions.editInventory.isPending;
  const roomType = view.roomTypes.find((r) => r.id === roomTypeId);

  function apply() {
    if (to < from) return toast.error("The end date is before the start date.");
    const range = { from, to, weekdays: weekdays.length ? weekdays : undefined };
    if (kind === "block") {
      actions.editInventory.mutate(
        { ...range, roomTypeId, blocked },
        {
          onSuccess: (result) => {
            if (result.skipped.length) {
              toast.warning(
                `${result.updated} night(s) updated. ${result.skipped.length} skipped because rooms are already booked: ${result.skipped
                  .slice(0, 4)
                  .join(", ")}${result.skipped.length > 4 ? "…" : ""}`,
              );
            } else toast.success(`${result.updated} night(s) updated`);
          },
          onError: (error) => toast.error(error.message),
        },
      );
      return;
    }
    if (!planIds.length) return toast.error("Pick at least one rate plan.");
    let fields: { price?: number | null; closed?: boolean };
    if (kind === "price") {
      const paise = rupeesToPaise(price);
      if (paise == null || paise < 100) return toast.error("Enter the price per night.");
      fields = { price: paise };
    } else if (kind === "reset") fields = { price: null };
    else fields = { closed: kind === "close" };
    actions.editRates.mutate(
      { ...range, ratePlanIds: planIds, ...fields },
      {
        onSuccess: (result) => toast.success(`${result.nights} night(s) updated for ${result.ratePlans} plan(s)`),
        onError: (error) => toast.error(error.message),
      },
    );
  }

  return (
    <Panel title="Change several nights" description="Pick dates (and optionally weekdays), then what to change.">
      <div className="space-y-5 p-5">
        <div className="flex flex-wrap gap-1.5">
          {KINDS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setKind(option.value)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium ring-1 transition",
                kind === option.value ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-600 ring-slate-200 hover:ring-slate-300",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="From">
            <input className="field" type="date" min={view.today} value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To (last night)">
            <input className="field" type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <Field label="Only on" hint="None selected = every night.">
            <div className="flex flex-wrap gap-1">
              {WEEKDAYS.map((label, day) => {
                const on = weekdays.includes(day);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setWeekdays(on ? weekdays.filter((d) => d !== day) : [...weekdays, day])}
                    className={cn(
                      "rounded-md px-2 py-1 text-[11px] font-medium ring-1",
                      on ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-600 ring-slate-200",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </Field>
        </div>

        {kind === "block" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Room type">
              <select className="field" value={roomTypeId} onChange={(e) => setRoomTypeId(e.target.value)}>
                {view.roomTypes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.totalUnits} rooms)
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Rooms blocked each night" hint="Out of sale, e.g. for maintenance or offline bookings. 0 unblocks.">
              <NumberInput value={blocked} min={0} max={roomType?.totalUnits ?? 1} onChange={setBlocked} />
            </Field>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Rate plans">
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                {view.roomTypes.map((r) => {
                  const plans = view.ratePlans.filter((p) => p.roomTypeId === r.id);
                  if (!plans.length) return null;
                  return (
                    <div key={r.id}>
                      <p className="px-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{r.name}</p>
                      {plans.map((plan) => (
                        <label key={plan.id} className="flex items-center gap-2 rounded px-1 py-1 text-sm text-slate-700 hover:bg-slate-50">
                          <input
                            type="checkbox"
                            className="accent-indigo-600"
                            checked={planIds.includes(plan.id)}
                            onChange={(e) =>
                              setPlanIds(e.target.checked ? [...planIds, plan.id] : planIds.filter((id) => id !== plan.id))
                            }
                          />
                          {plan.name}
                        </label>
                      ))}
                    </div>
                  );
                })}
              </div>
            </Field>
            {kind === "price" ? (
              <Field label="Price per night" hint="Before GST. Replaces the plan's price on these nights.">
                <RupeeInput value={price} onChange={setPrice} placeholder="5000" />
              </Field>
            ) : null}
          </div>
        )}
      </div>
      <div className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-5 py-3">
        <Button onClick={apply} disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          Apply
        </Button>
      </div>
    </Panel>
  );
}
