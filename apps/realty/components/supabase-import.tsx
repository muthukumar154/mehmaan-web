"use client";

import { Check, Database, Eye, Loader2, RefreshCw, Unplug } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Panel, Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AREA_UNITS,
  KIND_LABEL,
  MONEY_UNITS,
  priceLine,
  STATUS_LABEL,
  SYNC_FIELDS,
  syncValueKey,
  UNIT_LABEL,
  useSupabaseActions,
  useSupabaseColumns,
  useSupabaseStatus,
  type SupabaseColumns,
  type SupabaseStatus,
  type SyncField,
  type SyncFieldMap,
  type SyncMapping,
  type SyncPreviewRow,
  type SyncResult,
} from "@/lib/realty";

const errorText = (failure: unknown, fallback: string) => (failure instanceof Error ? failure.message : fallback);

const CHOICE_LABEL: Record<string, string> = {
  sale: "For sale",
  rent: "For rent",
  unfurnished: "Unfurnished",
  semi: "Semi-furnished",
  full: "Fully furnished",
  ...KIND_LABEL,
  ...STATUS_LABEL,
};

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

function resultLine(result: SyncResult): string {
  return [
    result.created ? `${result.created} new` : null,
    result.updated ? `${result.updated} changed` : null,
    result.restored ? `${result.restored} back` : null,
    result.hidden ? `${result.hidden} hidden (removed in Supabase)` : null,
    result.failed ? `${result.failed} couldn't be read` : null,
  ]
    .filter(Boolean)
    .join(" · ") || `No changes (${result.unchanged} up to date)`;
}

/**
 * Settings → "Import from Supabase": the client's own table, kept in step
 * with our listings. Connect, match columns, check a preview, then it syncs
 * every 10 minutes by itself.
 */
export function SupabaseImport({ slug, editable }: { slug: string; editable: boolean }) {
  const status = useSupabaseStatus(slug);
  const [editingConnection, setEditingConnection] = useState(false);
  const [matching, setMatching] = useState(false);

  if (status.isPending || !status.data) return <Skeleton className="h-64 rounded-2xl" />;
  const data = status.data;
  if (!editable) return <Summary slug={slug} status={data} editable={false} onConnection={() => undefined} onMatch={() => undefined} />;
  if (!data.connected || editingConnection)
    return <ConnectForm slug={slug} status={data} onDone={() => setEditingConnection(false)} onCancel={data.connected ? () => setEditingConnection(false) : null} />;
  if (!data.enabled || matching)
    return <MatchColumns slug={slug} status={data} onDone={() => setMatching(false)} onCancel={data.enabled ? () => setMatching(false) : null} />;
  return <Summary slug={slug} status={data} editable onConnection={() => setEditingConnection(true)} onMatch={() => setMatching(true)} />;
}

function ConnectForm({
  slug,
  status,
  onDone,
  onCancel,
}: {
  slug: string;
  status: SupabaseStatus;
  onDone: () => void;
  onCancel: (() => void) | null;
}) {
  const actions = useSupabaseActions(slug);
  const [url, setUrl] = useState(status.url ?? "");
  const [table, setTable] = useState(status.table ?? "");
  const [key, setKey] = useState("");

  async function connect() {
    try {
      await actions.connect.mutateAsync({ url, table, key: key.trim() || null });
      toast.success("Connected. Now match the columns.");
      setKey("");
      onDone();
    } catch (failure) {
      toast.error(errorText(failure, "Supabase couldn't be reached."));
    }
  }

  return (
    <Panel
      title="Import from Supabase"
      description="Already keep your properties in a Supabase table? Connect it, and your listings here stay in step with it: new rows added, changes copied, removed rows hidden. Every 10 minutes."
    >
      <div className="space-y-4 p-5">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate-800">Project URL</span>
          <Input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://abcd1234efgh.supabase.co" />
          <span className="block text-xs text-slate-500">https:// + the id in your dashboard&apos;s address (supabase.com/dashboard/project/<b>this-id</b>) + .supabase.co</span>
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate-800">Table</span>
          <Input value={table} onChange={(event) => setTable(event.target.value)} placeholder="properties" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate-800">Secret key</span>
          <Input
            type="password"
            autoComplete="off"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            placeholder={status.keySaved ? "Saved. Leave empty to keep it." : "sb_secret_…"}
          />
          <span className="block text-xs text-slate-500">
            Project Settings → API Keys → Secret keys (sb_secret_…), or the legacy service_role key. It is stored encrypted and
            only used to read this table; it is never shown again.
          </span>
        </label>
        <div className="flex justify-end gap-2">
          {onCancel ? (
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          ) : null}
          <Button disabled={actions.connect.isPending || !url.trim() || !table.trim() || (!key.trim() && !status.keySaved)} onClick={() => void connect()}>
            {actions.connect.isPending ? <Loader2 className="size-4 animate-spin" /> : <Database className="size-4" />}
            Connect
          </Button>
        </div>
      </div>
    </Panel>
  );
}

function MatchColumns({
  slug,
  status,
  onDone,
  onCancel,
}: {
  slug: string;
  status: SupabaseStatus;
  onDone: () => void;
  onCancel: (() => void) | null;
}) {
  const columns = useSupabaseColumns(slug, true);
  if (columns.isPending) return <Skeleton className="h-96 rounded-2xl" />;
  if (columns.error || !columns.data)
    return (
      <Panel title="Match columns">
        <p className="p-5 text-sm text-destructive">{errorText(columns.error, "The table couldn't be read.")}</p>
      </Panel>
    );
  return <MatchForm slug={slug} status={status} data={columns.data} onDone={onDone} onCancel={onCancel} />;
}

function MatchForm({
  slug,
  status,
  data,
  onDone,
  onCancel,
}: {
  slug: string;
  status: SupabaseStatus;
  data: SupabaseColumns;
  onDone: () => void;
  onCancel: (() => void) | null;
}) {
  const actions = useSupabaseActions(slug);
  const [mapping, setMapping] = useState<SyncMapping>(data.mapping);
  const [idColumn, setIdColumn] = useState(data.idColumn ?? "");
  const [preview, setPreview] = useState<SyncPreviewRow[] | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (field: SyncField, next: SyncFieldMap | null) => {
    setPreview(null);
    setMapping((current) => {
      const copy = { ...current };
      if (next) copy[field] = next;
      else delete copy[field];
      return copy;
    });
  };

  async function showPreview() {
    try {
      setPreview((await actions.preview.mutateAsync(mapping)).rows);
    } catch (failure) {
      toast.error(errorText(failure, "The preview couldn't be made."));
    }
  }

  async function saveAndImport() {
    setSaving(true);
    try {
      await actions.save.mutateAsync({ mapping, idColumn });
      const result = await actions.sync.mutateAsync();
      toast.success(`Imported: ${resultLine(result)}`);
      onDone();
    } catch (failure) {
      toast.error(errorText(failure, "The import didn't finish."));
    } finally {
      setSaving(false);
    }
  }

  const groups = [...new Set(SYNC_FIELDS.map((field) => field.group))];
  return (
    <Panel
      title="Match columns"
      description={`Which column of ${status.table} fills each of our fields. Guessed from the column names; check them, then preview.`}
    >
      <div className="space-y-6 p-5">
        <label className="flex flex-wrap items-center gap-3 text-sm">
          <span className="w-40 font-medium text-slate-800">Row id (never changes)</span>
          <ColumnSelect columns={data.columns} value={idColumn} onChange={setIdColumn} none={false} />
        </label>

        {groups.map((group) => (
          <section key={group} className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{group}</h3>
            {SYNC_FIELDS.filter((field) => field.group === group).map((field) => {
              const map = mapping[field.key];
              const choices = "choices" in field ? field.choices : null;
              const seen = choices && map ? [...new Set(data.sample.map((row) => syncValueKey(row[map.column])).filter(Boolean))] : [];
              return (
                <div key={field.key} className="space-y-2 rounded-xl border border-slate-100 px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="w-40 text-slate-800">{field.label}</span>
                    <ColumnSelect
                      columns={data.columns}
                      value={map?.column ?? ""}
                      onChange={(column) => set(field.key, column ? { ...map, column } : null)}
                    />
                    {map && "money" in field ? (
                      <select
                        aria-label={`${field.label}: numbers are in`}
                        value={map.unit ?? "rupees"}
                        onChange={(event) => set(field.key, { ...map, unit: event.target.value })}
                        className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm"
                      >
                        {MONEY_UNITS.map((unit) => (
                          <option key={unit} value={unit}>
                            numbers in {unit}
                          </option>
                        ))}
                      </select>
                    ) : null}
                    {map && "area" in field ? (
                      <select
                        aria-label={`${field.label} unit`}
                        value={map.unit ?? "sqft"}
                        onChange={(event) => set(field.key, { ...map, unit: event.target.value })}
                        className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm"
                      >
                        {AREA_UNITS.map((unit) => (
                          <option key={unit} value={unit}>
                            {UNIT_LABEL[unit]}
                          </option>
                        ))}
                      </select>
                    ) : null}
                    {map ? <SampleValue value={data.sample[0]?.[map.column]} /> : null}
                  </div>
                  {map && choices && seen.length ? (
                    <div className="flex flex-wrap gap-2 pl-0 sm:pl-[10.75rem]">
                      {seen.map((value) => (
                        <label key={value} className="flex items-center gap-1.5 text-xs text-slate-600">
                          <code className="rounded bg-slate-100 px-1.5 py-0.5">{value}</code>→
                          <select
                            value={map.values?.[value] ?? ""}
                            onChange={(event) => {
                              const values = { ...map.values };
                              if (event.target.value) values[value] = event.target.value;
                              else delete values[value];
                              set(field.key, { ...map, values });
                            }}
                            className="h-7 rounded border border-slate-200 bg-white px-1 text-xs"
                          >
                            <option value="">Guess</option>
                            {choices.map((choice) => (
                              <option key={choice} value={choice}>
                                {CHOICE_LABEL[choice] ?? choice}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </section>
        ))}

        {preview ? <Preview rows={preview} /> : null}

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          {onCancel ? (
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          ) : null}
          <Button variant="outline" disabled={actions.preview.isPending} onClick={() => void showPreview()}>
            {actions.preview.isPending ? <Loader2 className="size-4 animate-spin" /> : <Eye className="size-4" />}
            Preview 5 rows
          </Button>
          <Button disabled={saving || !idColumn || !preview} onClick={() => void saveAndImport()} title={preview ? undefined : "Preview first"}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            Save and import
          </Button>
        </div>
      </div>
    </Panel>
  );
}

function ColumnSelect({
  columns,
  value,
  onChange,
  none = true,
}: {
  columns: string[];
  value: string;
  onChange: (column: string) => void;
  none?: boolean;
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-9 min-w-48 rounded-md border border-slate-200 bg-white px-2 text-sm"
    >
      <option value="">{none ? "Not in the table" : "Pick a column"}</option>
      {columns.map((column) => (
        <option key={column} value={column}>
          {column}
        </option>
      ))}
    </select>
  );
}

function SampleValue({ value }: { value: unknown }) {
  const text = value === null || value === undefined ? "empty" : typeof value === "object" ? JSON.stringify(value) : String(value);
  return <span className="max-w-64 truncate text-xs text-slate-400">e.g. {text}</span>;
}

function Preview({ rows }: { rows: SyncPreviewRow[] }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">What the first rows become</h3>
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {rows.map((row, index) => (
          <li key={index} className="space-y-1 px-3 py-2.5 text-sm">
            {row.input ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-slate-900">{row.input.title}</span>
                <Pill tone={row.input.status === "available" ? "emerald" : "slate"}>{STATUS_LABEL[row.input.status]}</Pill>
                <span className="text-slate-500">
                  {[
                    KIND_LABEL[row.input.kind],
                    priceLine({ deal: row.input.deal, price: row.input.price ?? null, rent: row.input.rent ?? null }),
                    row.input.bhk ? `${row.input.bhk} BHK` : null,
                    `${row.input.address.locality}, ${row.input.address.city}`,
                    `${row.photoUrls.length} photo${row.photoUrls.length === 1 ? "" : "s"}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
            ) : (
              <span className="font-medium text-destructive">Can&apos;t be imported</span>
            )}
            {row.problems.map((problem) => (
              <p key={problem} className="text-xs text-amber-700">
                {problem}
              </p>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Summary({
  slug,
  status,
  editable,
  onConnection,
  onMatch,
}: {
  slug: string;
  status: SupabaseStatus;
  editable: boolean;
  onConnection: () => void;
  onMatch: () => void;
}) {
  const actions = useSupabaseActions(slug);
  const [confirming, setConfirming] = useState(false);
  const fields = useMemo(() => Object.keys(status.mapping ?? {}).length, [status.mapping]);

  async function syncNow() {
    try {
      toast.success(resultLine(await actions.sync.mutateAsync()));
    } catch (failure) {
      toast.error(errorText(failure, "The sync didn't finish."));
    }
  }

  async function disconnect() {
    try {
      await actions.disconnect.mutateAsync();
      toast.success("Disconnected. Your listings stay; they no longer change with Supabase.");
    } catch (failure) {
      toast.error(errorText(failure, "That didn't work."));
    }
  }

  if (!status.connected) {
    return (
      <Panel title="Import from Supabase">
        <p className="p-5 text-sm text-slate-500">Not connected. Only owners can connect it.</p>
      </Panel>
    );
  }
  const result = status.lastResult;
  return (
    <Panel
      title="Import from Supabase"
      description={`Listings stay in step with ${status.table} every 10 minutes. Edit them in Supabase: changes made here to synced fields are replaced at the next sync.`}
    >
      <div className="space-y-4 p-5 text-sm">
        <dl className="grid gap-2 sm:grid-cols-[10rem_1fr]">
          <dt className="text-slate-500">Project</dt>
          <dd className="truncate text-slate-800">{status.url}</dd>
          <dt className="text-slate-500">Table</dt>
          <dd className="text-slate-800">
            {status.table} · {fields} columns matched · id: {status.idColumn}
          </dd>
          <dt className="text-slate-500">Last sync</dt>
          <dd className="text-slate-800">{status.lastSyncAt ? `${when(status.lastSyncAt)} · ${result ? resultLine(result) : ""}` : "Not yet"}</dd>
        </dl>
        {result?.problems.length ? (
          <details className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <summary className="cursor-pointer font-medium">{result.problems.length} note{result.problems.length === 1 ? "" : "s"} from the last sync</summary>
            <ul className="mt-2 space-y-1">
              {result.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </details>
        ) : null}
        {editable ? (
          <div className="flex flex-wrap gap-2">
            <Button disabled={actions.sync.isPending} onClick={() => void syncNow()}>
              {actions.sync.isPending ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              Sync now
            </Button>
            <Button variant="outline" onClick={onMatch}>
              Change column matching
            </Button>
            <Button variant="outline" onClick={onConnection}>
              Change connection
            </Button>
            {confirming ? (
              <span className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                  Keep it
                </Button>
                <Button variant="destructive" size="sm" disabled={actions.disconnect.isPending} onClick={() => void disconnect()}>
                  Disconnect
                </Button>
              </span>
            ) : (
              <Button variant="ghost" className="text-rose-700" onClick={() => setConfirming(true)}>
                <Unplug className="size-4" /> Disconnect
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </Panel>
  );
}
