"use client";

import { Building2, Check, Database, Loader2, MapPin, Plus, ShieldAlert, Trash2, Users, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ProfileForm, Team } from "@/components/settings/settings";
import { useHotel } from "@/components/shell/hotel-context";
import { canManage, PageBody, PageHeader, Panel } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLandmarks, useSaveLandmarks, type Landmark } from "@/lib/realty";
import { cn } from "@/lib/utils";
import { SupabaseImport } from "./supabase-import";
import { useHotelSettings } from "@/lib/workspace";

type Tab = "profile" | "landmarks" | "import" | "team";
const TABS: Array<{ key: Tab; label: string; icon: LucideIcon }> = [
  { key: "profile", label: "Business profile", icon: Building2 },
  { key: "landmarks", label: "Landmarks", icon: MapPin },
  { key: "import", label: "Import from Supabase", icon: Database },
  { key: "team", label: "Team", icon: Users },
];

/** The business's details and contact (where lead alerts go), landmarks, and team. */
export function RealtySettings() {
  const { hotel: business } = useHotel();
  const [tab, setTab] = useState<Tab>("profile");
  const { data: settings, isPending } = useHotelSettings(business.slug);
  const editable = canManage(business.role);

  return (
    <PageBody>
      <PageHeader title="Settings" description={`Manage ${business.name}'s details, landmarks and team.`} />

      {!editable ? (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <ShieldAlert className="size-4 shrink-0" />
          Only owners can change settings. You can view them.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {TABS.map((option) => {
            const Icon = option.icon;
            return (
              <button
                key={option.key}
                onClick={() => setTab(option.key)}
                className={cn(
                  "flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition",
                  tab === option.key
                    ? "bg-white text-indigo-700 shadow-soft ring-1 ring-slate-200/70"
                    : "text-slate-600 hover:bg-white/60 hover:text-slate-900",
                )}
              >
                <Icon className="size-4" />
                {option.label}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0">
          {tab === "team" ? (
            <Team slug={business.slug} editable={editable} noun="Business" />
          ) : tab === "import" ? (
            <SupabaseImport slug={business.slug} editable={editable} />
          ) : tab === "landmarks" ? (
            <Landmarks slug={business.slug} editable={editable} />
          ) : isPending || !settings ? (
            <Skeleton className="h-96 rounded-2xl" />
          ) : (
            <ProfileForm key={settings.id} settings={settings} editable={editable} noun="Business" />
          )}
        </div>
      </div>
    </PageBody>
  );
}

type Row = { key: number; name: string; aliases: string; url: string };
let nextKey = 0;
const toRow = (landmark: Landmark): Row => ({
  key: nextKey++,
  name: landmark.name,
  aliases: landmark.aliases.join(", "),
  url: landmark.pin.url,
});

function Landmarks({ slug, editable }: { slug: string; editable: boolean }) {
  const { data, isPending } = useLandmarks(slug);
  if (isPending || !data) return <Skeleton className="h-64 rounded-2xl" />;
  return <LandmarksForm key={data.length} slug={slug} editable={editable} saved={data} />;
}

function LandmarksForm({ slug, editable, saved }: { slug: string; editable: boolean; saved: Landmark[] }) {
  const save = useSaveLandmarks(slug);
  const [rows, setRows] = useState<Row[]>(() => saved.map(toRow));
  const plain = (list: Row[]) => JSON.stringify(list.map((row) => [row.name, row.aliases, row.url]));
  const dirty = plain(rows) !== plain(saved.map(toRow));
  const change = (key: number, patch: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  function submit() {
    const landmarks = rows
      .filter((row) => row.name.trim() || row.url.trim())
      .map((row) => ({
        name: row.name.trim(),
        aliases: row.aliases
          .split(",")
          .map((alias) => alias.trim())
          .filter(Boolean),
        url: row.url.trim(),
      }));
    save.mutate(landmarks, {
      onSuccess: (result) => {
        setRows(result.map(toRow));
        toast.success("Landmarks saved");
      },
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <Panel
      title="Landmarks"
      description="Places customers say they want to live near. The assistant measures distance from these when a customer names one."
    >
      <div className="space-y-3 p-5">
        {rows.length ? null : (
          <p className="text-sm text-slate-500">No landmarks yet. Add IT parks, stations, schools or hospitals your customers ask about.</p>
        )}
        {rows.map((row) => (
          <fieldset key={row.key} disabled={!editable} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_1fr_auto]">
            <input
              className="field"
              placeholder="Name, e.g. Tidel Park"
              value={row.name}
              onChange={(event) => change(row.key, { name: event.target.value })}
              aria-label="Landmark name"
            />
            <input
              className="field"
              placeholder="Other names, e.g. Tidel, Taramani IT park"
              value={row.aliases}
              onChange={(event) => change(row.key, { aliases: event.target.value })}
              aria-label="Other names"
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remove ${row.name || "landmark"}`}
              onClick={() => setRows((current) => current.filter((other) => other.key !== row.key))}
            >
              <Trash2 className="size-4" />
            </Button>
            <input
              className="field sm:col-span-3"
              placeholder="Google Maps link (drop a pin → Share → copy link)"
              value={row.url}
              onChange={(event) => change(row.key, { url: event.target.value })}
              aria-label="Google Maps link"
            />
          </fieldset>
        ))}
        {editable ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRows((current) => [...current, { key: nextKey++, name: "", aliases: "", url: "" }])}
          >
            <Plus className="size-3.5" />
            Add landmark
          </Button>
        ) : null}
      </div>
      {editable ? (
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
          <span className="text-xs text-slate-500">{dirty ? "Unsaved changes" : "All changes saved"}</span>
          <Button disabled={!dirty || save.isPending} onClick={submit}>
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            Save landmarks
          </Button>
        </div>
      ) : null}
    </Panel>
  );
}
