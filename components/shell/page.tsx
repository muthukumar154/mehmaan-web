import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Title row at the top of every app page. */
export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">{eyebrow}</p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-[#1E1B4B] sm:text-[28px]">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-slate-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** Scrollable page body with consistent padding. */
export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="h-full overflow-y-auto">
      <div className={cn("mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-8 sm:py-8", className)}>{children}</div>
    </div>
  );
}

export function Panel({
  children,
  className,
  title,
  description,
  action,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <section className={cn("rounded-2xl border border-slate-200/70 bg-white shadow-soft", className)}>
      {title ? (
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-slate-500">{description}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

const TONES = {
  indigo: "from-indigo-500/15 to-indigo-500/0 text-indigo-600 ring-indigo-500/20",
  teal: "from-teal-500/15 to-teal-500/0 text-teal-600 ring-teal-500/20",
  amber: "from-amber-500/20 to-amber-500/0 text-amber-600 ring-amber-500/25",
  rose: "from-rose-500/15 to-rose-500/0 text-rose-600 ring-rose-500/20",
  violet: "from-violet-500/15 to-violet-500/0 text-violet-600 ring-violet-500/20",
} as const;

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "indigo",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: LucideIcon;
  tone?: keyof typeof TONES;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className={cn("pointer-events-none absolute -right-8 -top-8 size-32 rounded-full bg-gradient-to-br blur-xl", TONES[tone])} />
      <div className="relative flex items-start justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={cn("grid size-9 place-items-center rounded-xl bg-gradient-to-br ring-1", TONES[tone])}>
          <Icon className="size-[18px]" />
        </span>
      </div>
      <p className="relative mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</p>
      {hint ? <p className="relative mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-50 to-teal-50 ring-1 ring-indigo-100">
        <Icon className="size-6 text-indigo-500" />
      </span>
      <p className="mt-4 font-medium text-slate-900">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** Small coloured pill for statuses. */
export function Pill({
  children,
  tone = "slate",
  className,
}: {
  children: ReactNode;
  tone?: "slate" | "indigo" | "teal" | "amber" | "rose" | "emerald" | "violet";
  className?: string;
}) {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    indigo: "bg-indigo-50 text-indigo-700 ring-indigo-600/15",
    teal: "bg-teal-50 text-teal-700 ring-teal-600/15",
    amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
    rose: "bg-rose-50 text-rose-700 ring-rose-600/15",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
    violet: "bg-violet-50 text-violet-700 ring-violet-600/15",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-transparent ring-inset",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A role check for owner-only controls. */
export function canManage(role: string | null | undefined): boolean {
  return role === "owner" || role === "platform_admin";
}
