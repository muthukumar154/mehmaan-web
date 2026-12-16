"use client";

import { BedDouble, CalendarDays, Info, ReceiptIndianRupee, Settings2, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/shell/page";
import { Skeleton } from "@/components/ui/skeleton";
import { useBookingEngine } from "@/lib/booking-engine";
import { cn } from "@/lib/utils";
import { CalendarSection } from "./calendar";
import { RatePlansSection } from "./rate-plans";
import { RoomTypesSection } from "./room-types";
import { SettingsSection } from "./settings";

type Section = "rooms" | "rates" | "calendar" | "settings";

const SECTIONS: Array<{ key: Section; label: string; icon: LucideIcon }> = [
  { key: "rooms", label: "Room types", icon: BedDouble },
  { key: "rates", label: "Rate plans", icon: ReceiptIndianRupee },
  { key: "calendar", label: "Prices & availability", icon: CalendarDays },
  { key: "settings", label: "Booking settings", icon: Settings2 },
];

/**
 * Rooms & rates for the direct booking engine. The platform admin sees
 * everything; a hotel owner cannot add or delete room types or change the
 * admin-only settings (the API enforces the same).
 */
export function BookingEngineManager({ slug, platformAdmin }: { slug: string; platformAdmin: boolean }) {
  const { data, isPending, error } = useBookingEngine(slug);
  const [section, setSection] = useState<Section>("rooms");

  if (isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full max-w-xl rounded-xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }
  if (!data) {
    return <EmptyState icon={BedDouble} title="Couldn't load rooms & rates" description={error?.message} />;
  }

  return (
    <div className="space-y-5">
      {data.provider !== "direct" ? (
        <Notice>
          This hotel doesn&apos;t take bookings through Mehmaan yet
          {platformAdmin ? " — save “Mehmaan booking engine” as the provider above" : ""}. You can still set up rooms
          and prices now; guests see them once it is switched on.
        </Notice>
      ) : !data.policy.enabled ? (
        <Notice>
          Online booking is switched off{platformAdmin ? " (Booking settings → Accept booking requests)" : ""}. Guests
          can&apos;t send booking requests until it is on.
        </Notice>
      ) : null}

      <nav className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100/80 p-1" aria-label="Rooms and rates">
        {SECTIONS.map((option) => {
          const Icon = option.icon;
          const active = section === option.key;
          return (
            <button
              key={option.key}
              onClick={() => setSection(option.key)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition",
                active ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900",
              )}
            >
              <Icon className="size-4" />
              {option.label}
            </button>
          );
        })}
      </nav>

      {section === "rooms" ? (
        <RoomTypesSection slug={slug} view={data} platformAdmin={platformAdmin} />
      ) : section === "rates" ? (
        <RatePlansSection slug={slug} view={data} />
      ) : section === "calendar" ? (
        <CalendarSection slug={slug} view={data} />
      ) : (
        <SettingsSection key={JSON.stringify(data.policy)} slug={slug} policy={data.policy} platformAdmin={platformAdmin} />
      )}
    </div>
  );
}

export function Notice({ children, tone = "amber" }: { children: React.ReactNode; tone?: "amber" | "indigo" }) {
  return (
    <div
      className={cn(
        "flex gap-2.5 rounded-xl px-4 py-3 text-sm leading-relaxed ring-1",
        tone === "amber" ? "bg-amber-50 text-amber-900 ring-amber-200" : "bg-indigo-50 text-indigo-900 ring-indigo-200",
      )}
    >
      <Info className="mt-0.5 size-4 shrink-0" />
      <p>{children}</p>
    </div>
  );
}

/** A whole-number input that never holds NaN. */
export function NumberInput({
  value,
  onChange,
  min,
  max,
  className,
}: {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  className?: string;
}) {
  return (
    <input
      className={cn("field", className)}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={value}
      onChange={(event) => {
        const next = Math.round(Number(event.target.value));
        onChange(Number.isFinite(next) ? Math.min(max, Math.max(min, next)) : min);
      }}
    />
  );
}

/** A rupee amount typed as text (so "4,500" and "" both work). */
export function RupeeInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-sm text-slate-400">₹</span>
      <input
        className="field pl-7! tabular-nums"
        inputMode="decimal"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
