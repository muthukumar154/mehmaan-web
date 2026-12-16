"use client";

import { BedDouble, Baby, CalendarDays, Loader2, Mail, Phone, User, Users } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  BOOKING_LIMITS,
  childAgeLabel,
  emptyBookingForm,
  nextDay,
  range,
  toBookingPayload,
  validateBookingForm,
  type BookingFormErrors,
  type BookingFormPayload,
  type BookingFormValues,
} from "@/lib/booking";
import { cn } from "@/lib/utils";

/**
 * Stay details: dates, guests (with one age per child), rooms, contact and
 * special requests. Used full-page on /book/<token> and inside the widget.
 * `onSubmit` returns field errors from the server, or null when it worked.
 */
export function BookingForm({
  minCheckIn,
  onSubmit,
  submitLabel = "Send booking request",
  compact = false,
}: {
  /** Today at the hotel (YYYY-MM-DD). */
  minCheckIn: string;
  onSubmit: (payload: BookingFormPayload) => Promise<BookingFormErrors | null>;
  submitLabel?: string;
  compact?: boolean;
}) {
  const [values, setValues] = useState<BookingFormValues>(emptyBookingForm);
  const [errors, setErrors] = useState<BookingFormErrors>({});
  const [pending, setPending] = useState(false);

  function set(patch: Partial<BookingFormValues>) {
    setValues((current) => ({ ...current, ...patch }));
    // A corrected field clears its own error.
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key as keyof BookingFormErrors];
      return next;
    });
  }

  function setChildren(children: number) {
    // Keep the ages already picked; new children start without one.
    const childAges = Array.from({ length: children }, (_, index) => values.childAges[index] ?? null);
    set({ children, childAges });
  }

  function setChildAge(index: number, age: number | null) {
    const childAges = values.childAges.map((current, position) => (position === index ? age : current));
    setValues((current) => ({ ...current, childAges }));
    setErrors((current) => {
      const next = { ...current };
      delete next[`childAges.${index}`];
      delete next.childAges;
      return next;
    });
  }

  function setCheckIn(checkIn: string) {
    // A check-out that is no longer after check-in is cleared, not kept wrong.
    set(values.checkOut && checkIn && values.checkOut <= checkIn ? { checkIn, checkOut: "" } : { checkIn });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateBookingForm(values, minCheckIn);
    setErrors(found);
    if (Object.keys(found).length) {
      const first = Object.keys(found)[0];
      document.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
      return;
    }
    setPending(true);
    try {
      const serverErrors = await onSubmit(toBookingPayload(values));
      if (serverErrors) setErrors(serverErrors);
    } finally {
      setPending(false);
    }
  }

  const gap = compact ? "space-y-4" : "space-y-6";

  return (
    <form onSubmit={submit} noValidate className={gap}>
      <Section title="Your stay" compact={compact}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Check-in" icon={<CalendarDays />} error={errors.checkIn}>
            <input
              data-field="checkIn"
              type="date"
              className="field h-11"
              min={minCheckIn}
              value={values.checkIn}
              onChange={(event) => setCheckIn(event.target.value)}
              aria-invalid={Boolean(errors.checkIn)}
              required
            />
          </Field>
          <Field label="Check-out" icon={<CalendarDays />} error={errors.checkOut}>
            <input
              data-field="checkOut"
              type="date"
              className="field h-11"
              min={values.checkIn ? nextDay(values.checkIn) : nextDay(minCheckIn)}
              value={values.checkOut}
              onChange={(event) => set({ checkOut: event.target.value })}
              aria-invalid={Boolean(errors.checkOut)}
              required
            />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Adults" icon={<Users />}>
            <NumberSelect
              value={values.adults}
              options={range(BOOKING_LIMITS.adults.min, BOOKING_LIMITS.adults.max)}
              onChange={(adults) => set({ adults })}
            />
          </Field>
          <Field label="Children" icon={<Baby />}>
            <NumberSelect
              value={values.children}
              options={range(BOOKING_LIMITS.children.min, BOOKING_LIMITS.children.max)}
              onChange={setChildren}
            />
          </Field>
          <Field label="Rooms" icon={<BedDouble />}>
            <NumberSelect
              value={values.rooms}
              options={range(BOOKING_LIMITS.rooms.min, BOOKING_LIMITS.rooms.max)}
              onChange={(rooms) => set({ rooms })}
            />
          </Field>
        </div>
        {values.children > 0 ? (
          <div className="animate-rise rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
            <p className="mb-2.5 text-xs font-medium text-indigo-900">
              Age of each child at check-in
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {values.childAges.map((age, index) => (
                <Field
                  key={index}
                  label={`Child ${index + 1}`}
                  error={errors[`childAges.${index}`]}
                >
                  <select
                    data-field={`childAges.${index}`}
                    className="field h-11 bg-white"
                    value={age === null ? "" : String(age)}
                    onChange={(event) =>
                      setChildAge(index, event.target.value === "" ? null : Number(event.target.value))
                    }
                    aria-invalid={Boolean(errors[`childAges.${index}`])}
                    required
                  >
                    <option value="">Age</option>
                    {range(BOOKING_LIMITS.childAge.min, BOOKING_LIMITS.childAge.max).map((option) => (
                      <option key={option} value={option}>
                        {childAgeLabel(option)}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
            </div>
            {errors.childAges ? <p className="mt-2 text-xs text-rose-600">{errors.childAges}</p> : null}
          </div>
        ) : null}
      </Section>

      <Section title="Your details" compact={compact}>
        <Field label="Full name" icon={<User />} error={errors.guestName}>
          <input
            data-field="guestName"
            className="field h-11"
            autoComplete="name"
            value={values.guestName}
            onChange={(event) => set({ guestName: event.target.value })}
            aria-invalid={Boolean(errors.guestName)}
            required
          />
        </Field>
        <div className={cn("grid gap-3", !compact && "sm:grid-cols-2")}>
          <Field
            label="Phone number"
            icon={<Phone />}
            error={errors.phone}
            hint={errors.phone ? undefined : "e.g. 9876543210 or +919876543210"}
          >
            <input
              data-field="phone"
              type="tel"
              inputMode="tel"
              className="field h-11"
              autoComplete="tel"
              value={values.phone}
              onChange={(event) => set({ phone: event.target.value })}
              aria-invalid={Boolean(errors.phone)}
              required
            />
          </Field>
          <Field label="Email" icon={<Mail />} error={errors.email}>
            <input
              data-field="email"
              type="email"
              inputMode="email"
              className="field h-11"
              autoComplete="email"
              value={values.email}
              onChange={(event) => set({ email: event.target.value })}
              aria-invalid={Boolean(errors.email)}
              required
            />
          </Field>
        </div>
        <Field label="Special requests" optional error={errors.specialRequests}>
          <textarea
            data-field="specialRequests"
            className="field min-h-20 resize-y"
            maxLength={BOOKING_LIMITS.specialRequests}
            placeholder="Late check-in, extra bed, airport pickup…"
            value={values.specialRequests}
            onChange={(event) => set({ specialRequests: event.target.value })}
          />
        </Field>
      </Section>

      {errors.form ? (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {errors.form}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white shadow-lift transition hover:opacity-95 active:translate-y-px disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : null}
        {pending ? "Sending…" : submitLabel}
      </button>
    </form>
  );
}

function Section({ title, compact, children }: { title: string; compact: boolean; children: ReactNode }) {
  return (
    <fieldset className={compact ? "space-y-3" : "space-y-4"}>
      <legend className={cn("font-semibold text-[#1E1B4B]", compact ? "mb-2 text-sm" : "mb-3 text-base")}>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

function Field({
  label,
  icon,
  error,
  hint,
  optional,
  children,
}: {
  label: string;
  icon?: ReactNode;
  error?: string;
  hint?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0 space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600 [&_svg]:size-3.5 [&_svg]:text-slate-400">
        {icon}
        {label}
        {optional ? <span className="font-normal text-slate-400">(optional)</span> : null}
      </span>
      {children}
      {error ? (
        <span role="alert" className="block text-xs text-rose-600">
          {error}
        </span>
      ) : hint ? (
        <span className="block text-xs text-slate-400">{hint}</span>
      ) : null}
    </label>
  );
}

function NumberSelect({
  value,
  options,
  onChange,
}: {
  value: number;
  options: number[];
  onChange: (value: number) => void;
}) {
  return (
    <select className="field h-11" value={value} onChange={(event) => onChange(Number(event.target.value))}>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}
