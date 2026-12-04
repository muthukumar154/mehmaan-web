"use client";

import {
  Activity,
  Building2,
  CheckCircle2,
  Inbox,
  Loader2,
  Mail,
  MessagesSquare,
  Plus,
  RotateCcw,
  Server,
  ShieldAlert,
  Users,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, PageBody, PageHeader, Panel, Pill, StatCard } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { shortTime } from "@/lib/format";
import { useMe } from "@/lib/queries";
import {
  useAdminActions,
  useAdminOverview,
  useDemoRequests,
  useHealth,
  useJobs,
  useJobStats,
} from "@/lib/workspace";
import { cn } from "@/lib/utils";

type Tab = "hotels" | "demos" | "jobs" | "health";

export function Admin() {
  const { data: me } = useMe();
  const [tab, setTab] = useState<Tab>("hotels");
  const [creating, setCreating] = useState(false);
  const overview = useAdminOverview();

  if (me && !me.platformAdmin) {
    return (
      <PageBody>
        <Panel>
          <EmptyState icon={ShieldAlert} title="Platform admins only" description="This console is for the Mehmaan team." />
        </Panel>
      </PageBody>
    );
  }

  const totals = overview.data?.totals;
  const tabs: Array<{ key: Tab; label: string; badge?: number }> = [
    { key: "hotels", label: "Hotels" },
    { key: "demos", label: "Demo requests", badge: totals?.newDemoRequests },
    { key: "jobs", label: "Job queue" },
    { key: "health", label: "System health" },
  ];

  return (
    <PageBody>
      <PageHeader
        eyebrow="Platform"
        title="Admin console"
        description="Every hotel on Mehmaan, onboarding, demo requests and system health."
        actions={
          <Button size="lg" className="bg-brand shadow-lift" onClick={() => setCreating(true)}>
            <Plus className="size-4" />
            New hotel
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {totals ? (
          <>
            <StatCard label="Hotels" value={totals.hotels} hint={`${totals.activeHotels} active`} icon={Building2} />
            <StatCard label="Users" value={totals.users} icon={Users} tone="teal" />
            <StatCard label="Conversations" value={totals.conversations} icon={MessagesSquare} tone="violet" />
            <StatCard label="New demo requests" value={totals.newDemoRequests} icon={Mail} tone="amber" />
          </>
        ) : (
          Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-32 rounded-2xl" />)
        )}
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1 sm:w-fit">
        {tabs.map((option) => (
          <button
            key={option.key}
            onClick={() => setTab(option.key)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium transition",
              tab === option.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900",
            )}
          >
            {option.label}
            {option.badge ? (
              <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-semibold text-amber-950">{option.badge}</span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === "hotels" ? <Hotels /> : tab === "demos" ? <Demos /> : tab === "jobs" ? <Jobs /> : <Health />}

      <CreateHotel open={creating} onClose={() => setCreating(false)} />
    </PageBody>
  );
}

function Hotels() {
  const { data, isPending } = useAdminOverview();
  return (
    <Panel>
      {isPending ? (
        <div className="space-y-2 p-5">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-12" />
          ))}
        </div>
      ) : data?.hotels.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs font-medium uppercase tracking-wide text-slate-400">
                <th className="px-5 py-3">Hotel</th>
                <th className="px-5 py-3">Channels</th>
                <th className="px-5 py-3 text-right">Conversations</th>
                <th className="px-5 py-3 text-right">Team</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.hotels.map((hotel) => (
                <tr key={hotel.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-slate-900">{hotel.name}</p>
                    <p className="text-xs text-slate-500">
                      {hotel.slug}
                      {hotel.address?.city ? ` · ${hotel.address.city}` : ""}
                    </p>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex gap-1.5">
                      <Pill tone={hotel.channel.whatsappEnabled ? "emerald" : "slate"}>WhatsApp</Pill>
                      <Pill tone={hotel.channel.instagramEnabled ? "rose" : "slate"}>Instagram</Pill>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums">{hotel.conversations}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums">{hotel.members}</td>
                  <td className="px-5 py-3.5">
                    <Pill tone={hotel.status === "active" ? "teal" : "slate"} className="capitalize">
                      {hotel.status}
                    </Pill>
                  </td>
                  <td className="px-5 py-3.5 text-slate-500">{shortTime(hotel.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={Building2} title="No hotels yet" />
      )}
    </Panel>
  );
}

const DEMO_STATUSES = ["new", "contacted", "won", "closed"] as const;

function Demos() {
  const { data, isPending } = useDemoRequests();
  const { setDemoStatus } = useAdminActions();
  if (isPending) return <Skeleton className="h-64 rounded-2xl" />;
  if (!data?.length) {
    return (
      <Panel>
        <EmptyState icon={Inbox} title="No demo requests yet" description="Requests from the website's demo form appear here." />
      </Panel>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {data.map((request) => (
        <article key={request.id} className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-slate-900">{request.hotelName}</p>
              <p className="text-sm text-slate-500">
                {request.name}
                {request.city ? ` · ${request.city}` : ""}
                {request.rooms ? ` · ${request.rooms} rooms` : ""}
              </p>
            </div>
            <select
              value={request.status}
              onChange={(event) =>
                setDemoStatus.mutate(
                  { id: request.id, status: event.target.value },
                  { onError: (error) => toast.error(error.message) },
                )
              }
              className="field h-8 w-28 capitalize"
              aria-label="Request status"
            >
              {DEMO_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
          {request.message ? (
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-600">{request.message}</p>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <a href={`mailto:${request.email}`} className="font-medium text-indigo-600 hover:underline">
              {request.email}
            </a>
            {request.phone ? <span>{request.phone}</span> : null}
            <span className="ml-auto">{shortTime(request.createdAt)}</span>
          </div>
        </article>
      ))}
    </div>
  );
}

function Jobs() {
  const [status, setStatus] = useState("all");
  const { data, isPending } = useJobs(status);
  const stats = useJobStats();
  const { retryJob } = useAdminActions();
  const counts = (stats.data ?? {}) as Record<string, number | string | null>;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {(["pending", "running", "failed"] as const).map((key) => (
          <div key={key} className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft">
            <p className="text-xs font-medium capitalize text-slate-500">{key}</p>
            <p className={cn("mt-1 text-2xl font-semibold tabular-nums", key === "failed" && Number(counts[key]) > 0 && "text-rose-600")}>
              {typeof counts[key] === "number" ? counts[key] : "–"}
            </p>
          </div>
        ))}
      </div>
      <Panel
        title="Recent jobs"
        action={
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="field h-8 w-32" aria-label="Filter jobs">
            {["all", "pending", "running", "done", "failed"].map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        }
      >
        {isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : data?.jobs.length ? (
          <ul className="divide-y divide-slate-100">
            {data.jobs.map((job) => (
              <li key={job.id} className="flex items-center gap-3 px-5 py-3">
                {job.status === "failed" ? (
                  <XCircle className="size-4 shrink-0 text-rose-500" />
                ) : job.status === "done" ? (
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
                ) : (
                  <Loader2 className="size-4 shrink-0 animate-spin text-indigo-500" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs font-medium text-slate-800">{job.type}</p>
                  {job.lastError ? <p className="truncate text-xs text-rose-600">{job.lastError}</p> : null}
                </div>
                <span className="text-xs text-slate-400">
                  {job.attempts} attempt{job.attempts === 1 ? "" : "s"} · {shortTime(job.updatedAt)}
                </span>
                {job.status === "failed" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={retryJob.isPending}
                    onClick={() =>
                      retryJob.mutate(job.id, {
                        onSuccess: () => toast.success("Queued again"),
                        onError: (error) => toast.error(error.message),
                      })
                    }
                  >
                    <RotateCcw className="size-3.5" />
                    Retry
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={Activity} title="No jobs" />
        )}
      </Panel>
    </div>
  );
}

function Health() {
  const { data, isPending, error } = useHealth();
  if (isPending) return <Skeleton className="h-48 rounded-2xl" />;
  if (!data) return <Panel><EmptyState icon={Server} title="Health check unavailable" description={error?.message} /></Panel>;
  const up = data.status === "ok";
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className={cn("rounded-2xl p-5 text-white shadow-lift md:row-span-2", up ? "bg-brand" : "bg-rose-600")}>
        <Server className="size-6 opacity-80" />
        <p className="mt-6 text-sm opacity-80">API status</p>
        <p className="text-3xl font-semibold capitalize">{up ? "Healthy" : data.status}</p>
        <p className="mt-4 text-xs opacity-80">
          {data.environment} · up {Math.floor(data.uptimeSeconds / 3600)}h {Math.floor((data.uptimeSeconds % 3600) / 60)}m
        </p>
      </div>
      {Object.entries(data.dependencies).map(([name, dependency]) => (
        <div key={name} className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <p className="font-medium uppercase tracking-wide text-slate-700">{name}</p>
            <Pill tone={dependency.status === "up" ? "emerald" : "rose"}>{dependency.status}</Pill>
          </div>
          {dependency.latencyMs !== undefined ? (
            <p className="mt-3 text-2xl font-semibold tabular-nums">
              {dependency.latencyMs}
              <span className="text-sm font-normal text-slate-500"> ms</span>
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function CreateHotel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { createHotel } = useAdminActions();
  const empty = { name: "", slug: "", city: "", timezone: "Asia/Kolkata", email: "", ownerName: "", password: "" };
  const [form, setForm] = useState(empty);
  const [slugTouched, setSlugTouched] = useState(false);
  const [needsPassword, setNeedsPassword] = useState(false);

  const slugify = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50);

  function submit() {
    createHotel.mutate(
      {
        name: form.name,
        slug: form.slug,
        city: form.city || undefined,
        timezone: form.timezone,
        owner: { email: form.email, name: form.ownerName || undefined, password: form.password || undefined },
      },
      {
        onSuccess: (result) => {
          toast.success(result.createdAccount ? "Hotel and owner account created" : "Hotel created");
          setForm(empty);
          setSlugTouched(false);
          setNeedsPassword(false);
          onClose();
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code === "password_required") {
            setNeedsPassword(true);
            toast.message("The owner is new — set a temporary password.");
          } else toast.error(error.message);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Onboard a new hotel</DialogTitle>
          <DialogDescription>Creates the hotel and links its owner. Channels are connected afterwards.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-sm font-medium">Hotel name</span>
            <input
              className="field"
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value, slug: slugTouched ? form.slug : slugify(event.target.value) })
              }
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-sm font-medium">Address (slug)</span>
            <input
              className="field font-mono text-xs"
              value={form.slug}
              onChange={(event) => {
                setSlugTouched(true);
                setForm({ ...form, slug: slugify(event.target.value) });
              }}
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-sm font-medium">City</span>
            <input className="field" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} />
          </label>
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-sm font-medium">Owner email</span>
            <input
              className="field"
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </label>
          {needsPassword ? (
            <>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">Owner name</span>
                <input
                  className="field"
                  value={form.ownerName}
                  onChange={(event) => setForm({ ...form, ownerName: event.target.value })}
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">Temporary password</span>
                <input
                  className="field"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                />
              </label>
            </>
          ) : null}
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={form.name.trim().length < 2 || form.slug.length < 3 || !form.email.includes("@") || createHotel.isPending}
            onClick={submit}
          >
            {createHotel.isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Create hotel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
