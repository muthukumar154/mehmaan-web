"use client";

import { Activity, CheckCircle2, Inbox, Loader2, Plus, RotateCcw, Server, SlidersHorizontal, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, PageBody, PageHeader, Panel, Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { shortTime } from "@/lib/format";
import type { Industry } from "@/lib/industry";
import { slugify, slugTyping } from "@/lib/slug";
import {
  useAdminActions,
  useDemoRequests,
  useHealth,
  useJobs,
  useJobStats,
} from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { useAdminScope } from "./scope";

/**
 * Platform-wide pages of the admin area: demo requests, the job queue, system
 * health and the new-hotel dialog. Moved here unchanged from the old
 * single-page console; the hotel list and per-hotel config live in their own
 * components.
 */

export function DemosPage() {
  return (
    <PageBody>
      <PageHeader eyebrow="Platform" title="Demo requests" description="Requests from the website's demo form." />
      <Demos />
    </PageBody>
  );
}

export function JobsPage() {
  return (
    <PageBody>
      <PageHeader eyebrow="Platform" title="Job queue" description="Background jobs: sends, ingestion and emails." />
      <Jobs />
    </PageBody>
  );
}

export function HealthPage() {
  return (
    <PageBody>
      <PageHeader eyebrow="Platform" title="System health" description="API status and its dependencies." />
      <Health />
    </PageBody>
  );
}

export function GlobalConfigPage() {
  return (
    <PageBody>
      <PageHeader eyebrow="Platform" title="Global config" />
      <Panel>
        <EmptyState
          icon={SlidersHorizontal}
          title="Coming soon"
          description="Platform-wide defaults for models, budgets and new hotels will live here. Until then, configure each hotel from Hotels."
        />
      </Panel>
    </PageBody>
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
              className="field h-8 w-28! capitalize"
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
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="field h-8 w-32!" aria-label="Filter jobs">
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

export function CreateHotel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { createHotel } = useAdminActions();
  const router = useRouter();
  const { industry, base } = useAdminScope();
  const empty = { industry: industry ?? ("hotel" as Industry), name: "", slug: "", city: "", timezone: "Asia/Kolkata", email: "", ownerName: "", password: "" };
  const [form, setForm] = useState(empty);
  const [slugTouched, setSlugTouched] = useState(false);
  const [needsPassword, setNeedsPassword] = useState(false);

  const noun = form.industry === "retail" ? "Shop" : form.industry === "realty" ? "Business" : "Hotel";


  function submit() {
    createHotel.mutate(
      {
        industry: form.industry,
        name: form.name,
        slug: slugify(form.slug),
        city: form.city || undefined,
        timezone: form.timezone,
        owner: { email: form.email, name: form.ownerName || undefined, password: form.password || undefined },
      },
      {
        onSuccess: (result) => {
          toast.success(result.createdAccount ? `${noun} and owner account created` : `${noun} created`);
          const slug = slugify(form.slug);
          setForm(empty);
          setSlugTouched(false);
          setNeedsPassword(false);
          onClose();
          router.push(`${base}/${slug}`);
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
          <DialogTitle>Onboard a new {industry ? noun.toLowerCase() : "business"}</DialogTitle>
          <DialogDescription>Creates the {industry ? noun.toLowerCase() : "business"} and links its owner. Channels are connected afterwards.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {industry ? null : (
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-sm font-medium">Business type</span>
              <select
                className="field"
                value={form.industry}
                onChange={(event) => setForm({ ...form, industry: event.target.value as Industry })}
              >
                <option value="hotel">Hotel</option>
                <option value="retail">Shop (retail)</option>
                <option value="realty">Real estate</option>
              </select>
              <span className="block text-xs text-slate-500">This can&apos;t be changed later.</span>
            </label>
          )}
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-sm font-medium">{noun} name</span>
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
                setForm({ ...form, slug: slugTyping(event.target.value) });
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
            Create {noun.toLowerCase()}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
