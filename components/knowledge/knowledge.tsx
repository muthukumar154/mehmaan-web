"use client";

import {
  BedDouble,
  BookOpen,
  Building2,
  CircleAlert,
  CircleHelp,
  Download,
  FileText,
  FileUp,
  Loader2,
  MapPin,
  MessageSquareQuote,
  PartyPopper,
  PenLine,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { useDeferredValue, useRef, useState } from "react";
import { toast } from "sonner";
import { canManage, EmptyState, PageBody, PageHeader, Panel, Pill } from "@/components/shell/page";
import { useHotel } from "@/components/shell/hotel-context";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { shortTime } from "@/lib/format";
import { industryOf } from "@/lib/industry";
import {
  downloadSourceFile,
  KB_DOCUMENT_ACCEPT,
  KB_DOCUMENT_MAX_BYTES,
  SOURCE_TYPES,
  useKbSearch,
  useSource,
  useSourceActions,
  useSources,
  type KbQueued,
  type KbSource,
  type KbSourceDetail,
  type KbSourceStatus,
  type SourceType,
} from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { NoticesPanel } from "./notices";
import { WORDING, type Starter } from "./wording";

export const SOURCE_META: Record<SourceType, { label: string; icon: LucideIcon; tone: string }> = {
  profile: { label: "Hotel profile", icon: Building2, tone: "bg-indigo-50 text-indigo-600" },
  rooms: { label: "Rooms", icon: BedDouble, tone: "bg-sky-50 text-sky-600" },
  dining: { label: "Dining", icon: UtensilsCrossed, tone: "bg-orange-50 text-orange-600" },
  policies: { label: "Policies", icon: ShieldCheck, tone: "bg-emerald-50 text-emerald-600" },
  amenities: { label: "Amenities", icon: PartyPopper, tone: "bg-pink-50 text-pink-600" },
  location: { label: "Location", icon: MapPin, tone: "bg-teal-50 text-teal-600" },
  faq: { label: "FAQ", icon: CircleHelp, tone: "bg-violet-50 text-violet-600" },
  staff_answer: { label: "Staff answers", icon: MessageSquareQuote, tone: "bg-amber-50 text-amber-700" },
  other: { label: "Other", icon: FileText, tone: "bg-slate-100 text-slate-600" },
};

function keyFromTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base.length >= 2 ? base : `source-${Date.now().toString(36)}`;
}

/** The words for the business on screen: a hotel or a shop. */
function useWording() {
  return WORDING[industryOf(useHotel().hotel)];
}

export function Knowledge() {
  const { hotel } = useHotel();
  const words = useWording();
  const [starter, setStarter] = useState<Starter | null>(null);
  const { data, isPending } = useSources(hotel.slug);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [filter, setFilter] = useState<SourceType | "all">("all");
  const editable = canManage(hotel.role);

  // Each key's newest version, whatever its status, so a document that is
  // still processing or failed is visible too.
  const sources = data?.sources ?? [];
  const visible = filter === "all" ? sources : sources.filter((source) => source.type === filter);
  const typesPresent = SOURCE_TYPES.filter((type) => sources.some((source) => source.type === type));
  const totalChunks = sources
    .filter((source) => source.status === "active")
    .reduce((sum, source) => sum + (source.chunks ?? 0), 0);
  const processing = sources.filter((source) => source.status === "processing").length;
  const failed = sources.filter((source) => source.status === "failed").length;
  const missing = words.starters.filter((item) => !sources.some((source) => source.externalKey === item.key));

  function open(key: string, from: Starter | null = null) {
    setStarter(from);
    setEditing(key);
  }

  return (
    <PageBody>
      <PageHeader
        title={words.title}
        description={words.description}
        actions={
          editable ? (
            <Button size="lg" onClick={() => open("new")} className="bg-brand shadow-lift">
              <Plus className="size-4" />
              Add knowledge
            </Button>
          ) : null
        }
      />

      {editable && data && missing.length ? (
        <Panel
          title="Customers often ask about these"
          description="Pick a topic, fill in what applies and save. Lines you leave empty are skipped."
        >
          <div className="flex flex-wrap gap-2 p-5">
            {missing.map((item) => (
              <Button key={item.key} variant="outline" onClick={() => open("new", item)}>
                <Plus className="size-4" />
                {item.title}
              </Button>
            ))}
          </div>
        </Panel>
      ) : null}

      <TestPanel slug={hotel.slug} />

      <NoticesPanel slug={hotel.slug} editable={editable} />

      <div className="flex flex-wrap items-center gap-2">
        <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
          All <span className="opacity-60">{sources.length}</span>
        </FilterChip>
        {typesPresent.map((type) => (
          <FilterChip key={type} active={filter === type} onClick={() => setFilter(type)}>
            {words.labels[type] ?? SOURCE_META[type].label}{" "}
            <span className="opacity-60">{sources.filter((source) => source.type === type).length}</span>
          </FilterChip>
        ))}
        <p className="ml-auto text-xs text-slate-500">
          {sources.length} sources · {totalChunks} passages indexed
          {processing ? ` · ${processing} processing` : ""}
          {failed ? <span className="text-rose-600"> · {failed} failed</span> : null}
        </p>
      </div>

      {isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : visible.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((source) => (
            <SourceCard key={source.externalKey} source={source} onOpen={() => open(source.externalKey)} />
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState
            icon={BookOpen}
            title="Nothing here yet"
            description={words.empty}
            action={
              editable ? (
                <Button onClick={() => open("new")}>
                  <Plus className="size-4" />
                  Add knowledge
                </Button>
              ) : null
            }
          />
        </Panel>
      )}

      <SourceEditor
        slug={hotel.slug}
        sourceKey={editing}
        editable={editable}
        starter={starter}
        existingKeys={sources.map((source) => source.externalKey)}
        onClose={() => setEditing(null)}
      />
    </PageBody>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-full px-3 py-1.5 text-xs font-medium transition",
        active ? "bg-[#1E1B4B] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300",
      )}
    >
      {children}
    </button>
  );
}

function SourceCard({ source, onOpen }: { source: KbSource; onOpen: () => void }) {
  const meta = SOURCE_META[source.type] ?? SOURCE_META.other;
  const words = useWording();
  const Icon = meta.icon;
  return (
    <button
      onClick={onOpen}
      className="group flex min-h-40 flex-col gap-0 rounded-2xl border border-slate-200/70 bg-white p-5 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lift"
    >
      <div className="flex items-center justify-between">
        <span className={cn("grid size-10 place-items-center rounded-xl", meta.tone)}>
          <Icon className="size-5" />
        </span>
        <div className="flex items-center gap-1.5">
          <StatusPill status={source.status} />
          <Pill>v{source.version}</Pill>
        </div>
      </div>
      <p className="mt-4 line-clamp-2 font-medium text-slate-900 group-hover:text-indigo-700">{source.title}</p>
      <p className="mb-3 mt-1 flex items-center gap-1.5 text-xs text-slate-500">
        {words.labels[source.type] ?? meta.label}
        {source.file ? (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-600">
            {source.file.kind === "markdown" ? "text" : source.file.kind}
          </span>
        ) : null}
        {source.file && source.textEdited ? (
          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium uppercase text-amber-700">edited</span>
        ) : null}
      </p>
      {source.status === "failed" && source.failureReason ? (
        <p className="mt-2 line-clamp-2 text-xs text-rose-600">{source.failureReason}</p>
      ) : null}
      {source.status !== "active" && source.liveVersion ? (
        <p className="mt-2 text-xs text-slate-500">{words.customers} are still answered from v{source.liveVersion}.</p>
      ) : null}
      <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400">
        <span>{source.status === "active" ? `${source.chunks ?? "–"} passages` : " "}</span>
        <span>Updated {shortTime(source.updatedAt)}</span>
      </div>
    </button>
  );
}

const STATUS_META: Record<KbSourceStatus, { label: string; tone: "emerald" | "amber" | "rose" | "slate" }> = {
  active: { label: "Live", tone: "emerald" },
  processing: { label: "Processing", tone: "amber" },
  failed: { label: "Failed", tone: "rose" },
  superseded: { label: "Replaced", tone: "slate" },
  removed: { label: "Removed", tone: "slate" },
};

function StatusPill({ status }: { status: KbSourceStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.active;
  return (
    <Pill tone={meta.tone}>
      {status === "processing" ? <Loader2 className="size-3 animate-spin" /> : null}
      {meta.label}
    </Pill>
  );
}

function savedToast(result: KbQueued) {
  if (result.status === "reused") toast("No changes to save");
  else toast.success("Saved · indexing now. It goes live in a few seconds.");
}

/** Why the newest version failed, with a retry for staff who can manage. */
function FailureBanner({
  slug,
  source,
  editable,
}: {
  slug: string;
  source: Pick<KbSourceDetail, "externalKey" | "status" | "failureReason">;
  editable: boolean;
}) {
  const { retry } = useSourceActions(slug);
  const words = useWording();
  if (source.status === "processing") {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <Loader2 className="size-4 animate-spin" />
        Indexing this version. {words.customers} get the previous version until it is ready.
      </div>
    );
  }
  if (source.status !== "failed") return null;
  return (
    <div className="flex items-start gap-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <CircleAlert className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">This version could not be indexed.</p>
        {source.failureReason ? <p className="mt-0.5 text-rose-700">{source.failureReason}</p> : null}
      </div>
      {editable ? (
        <Button
          size="sm"
          variant="outline"
          disabled={retry.isPending}
          onClick={() =>
            retry.mutate(source.externalKey, {
              onSuccess: () => toast("Queued again"),
              onError: (error) => toast.error(error.message),
            })
          }
        >
          {retry.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          Retry
        </Button>
      ) : null}
    </div>
  );
}

function TestPanel({ slug }: { slug: string }) {
  const words = useWording().test;
  const [question, setQuestion] = useState("");
  const q = useDeferredValue(question);
  const { data, isFetching } = useKbSearch(slug, q);

  return (
    <div className="relative overflow-hidden rounded-2xl bg-night p-6 text-white shadow-lift">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" />
      <div className="relative">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Sparkles className="size-4 text-teal-300" />
          {words.title}
        </div>
        <p className="mt-1 text-sm text-indigo-100/70">
          {words.description}
        </p>
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-indigo-200/60" />
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder={words.placeholder}
            className="h-12 w-full rounded-xl border border-white/15 bg-white/10 pl-11 pr-10 text-sm text-white placeholder:text-indigo-200/50 outline-none backdrop-blur transition focus:border-teal-300/60 focus:bg-white/15"
          />
          {isFetching ? <Loader2 className="absolute right-4 top-1/2 size-4 -translate-y-1/2 animate-spin text-indigo-200" /> : null}
        </div>

        {q.trim().length >= 2 && data ? (
          <div className="mt-4 space-y-2">
            {data.chunks.length ? (
              data.chunks.slice(0, 3).map((chunk, index) => (
                <div key={chunk.id} className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] text-indigo-200/70">
                    <span className="grid size-5 place-items-center rounded-full bg-white/10 font-semibold text-white">
                      {index + 1}
                    </span>
                    <span className="font-medium text-indigo-100">{chunk.sourceTitle}</span>
                    <span className="ml-auto tabular-nums">match {chunk.score.toFixed(3)}</span>
                  </div>
                  <p className="line-clamp-3 text-sm leading-relaxed text-indigo-50/90">{chunk.content}</p>
                </div>
              ))
            ) : (
              <p className="rounded-xl border border-amber-300/30 bg-amber-400/10 p-3 text-sm text-amber-100">
                {words.nothing}
              </p>
            )}
            {data.degraded ? (
              <p className="text-[11px] text-indigo-200/60">Search is running in keyword-only mode.</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
function SourceEditor({
  slug,
  sourceKey,
  starter,
  editable,
  existingKeys,
  onClose,
}: {
  slug: string;
  sourceKey: string | "new" | null;
  /** The ready-made start for a new one, if any. */
  starter: Starter | null;
  editable: boolean;
  existingKeys: string[];
  onClose: () => void;
}) {
  const words = useWording();
  const isNew = sourceKey === "new";
  const { data: source, isPending } = useSource(slug, sourceKey && !isNew ? sourceKey : null);
  const [mode, setMode] = useState<"write" | "upload">("write");

  return (
    <Sheet open={sourceKey !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-xl">
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle className="text-lg">{isNew ? (starter?.title ?? "Add knowledge") : editable ? "Edit knowledge" : "Knowledge"}</SheetTitle>
          <SheetDescription>
            {source?.file
              ? "An uploaded document. Edit its text or replace the file to change what the assistant knows."
              : words.editorHint}
          </SheetDescription>
          {isNew && editable && !starter ? (
            <div className="mt-3 flex gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  ["write", "Write", PenLine],
                  ["upload", "Upload document", FileUp],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMode(value)}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition",
                    mode === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900",
                  )}
                >
                  <Icon className="size-4" />
                  {label}
                </button>
              ))}
            </div>
          ) : null}
        </SheetHeader>

        {sourceKey === null ? null : !isNew && (isPending || !source) ? (
          <div className="space-y-3 p-6">
            <Skeleton className="h-9" />
            <Skeleton className="h-64" />
          </div>
        ) : isNew && mode === "upload" && !starter ? (
          <UploadForm slug={slug} replacing={null} onClose={onClose} />
        ) : source?.file ? (
          <DocumentView
            key={`${sourceKey}:${source.version}`}
            slug={slug}
            source={source}
            editable={editable}
            onClose={onClose}
          />
        ) : (
          // Keyed so each source (and each saved version) starts with fresh form state.
          <SourceForm
            key={isNew ? `new:${starter?.key ?? ""}` : `${sourceKey}:${source?.version}`}
            slug={slug}
            sourceKey={isNew ? null : sourceKey}
            initial={
              isNew || !source
                ? { title: starter?.title ?? "", type: starter?.type ?? "faq", body: starter?.body ?? "", rebuilt: false }
                : { title: source.title, type: source.type, body: source.body, rebuilt: source.bodySource === "chunks" }
            }
            starter={isNew ? starter : null}
            detail={isNew ? null : (source ?? null)}
            editable={editable}
            existingKeys={existingKeys}
            onClose={onClose}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function SourceForm({
  slug,
  sourceKey,
  starter,
  initial,
  detail,
  editable,
  existingKeys,
  onClose,
}: {
  slug: string;
  /** Null when adding a new source. */
  sourceKey: string | null;
  starter: Starter | null;
  initial: { title: string; type: SourceType; body: string; rebuilt: boolean };
  /** The newest version, for its processing or failure state. */
  detail: KbSourceDetail | null;
  editable: boolean;
  existingKeys: string[];
  onClose: () => void;
}) {
  const { save, retire } = useSourceActions(slug);
  const [title, setTitle] = useState(initial.title);
  const [type, setType] = useState<SourceType>(initial.type);
  const [body, setBody] = useState(initial.body);
  const words = useWording();
  const isNew = sourceKey === null;
  // A question left without an answer would read as a fact to the assistant.
  const unanswered = new Set(starter?.body.split("\n").map((line) => line.trim()));
  const text = body
    .split("\n")
    .filter((line) => !line.trim() || !unanswered.has(line.trim()))
    .join("\n")
    .trim();

  function submit() {
    let externalKey = sourceKey ?? starter?.key ?? keyFromTitle(title);
    if (isNew && existingKeys.includes(externalKey)) externalKey = `${externalKey}-${Date.now().toString(36)}`;
    save.mutate(
      { type, externalKey, title: title.trim(), body: text },
      {
        onSuccess: (result) => {
          savedToast(result);
          onClose();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  const valid = title.trim().length >= 3 && text.length >= 20;

  return (
    <>
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        {detail ? <FailureBanner slug={slug} source={detail} editable={editable} /> : null}
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate-700">Title</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={!editable}
            placeholder={words.titlePlaceholder}
            className="field"
          />
        </label>
        <CategoryPicker value={type} onChange={setType} disabled={!editable} />
        <label className="block space-y-1.5">
          <span className="flex items-center justify-between text-sm font-medium text-slate-700">
            Content
            <span className="text-xs font-normal text-slate-400">{body.length.toLocaleString()} characters</span>
          </span>
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            disabled={!editable}
            rows={16}
            placeholder={words.contentPlaceholder}
            className="field"
          />
          {initial.rebuilt ? (
            <span className="block text-xs text-amber-700">
              This older source was rebuilt from its indexed passages; check the spacing before saving.
            </span>
          ) : null}
        </label>
      </div>

      {editable ? (
        <div className="flex items-center gap-2 border-t bg-slate-50/80 px-6 py-4">
          {sourceKey ? (
            <Button
              variant="ghost"
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              disabled={retire.isPending}
              onClick={() =>
                retire.mutate(sourceKey, {
                  onSuccess: (result) => {
                    toast(
                      result.reopenedGap
                        ? "Removed. The question is back in Guest questions, with your answer as a draft."
                        : "Removed from the knowledge base",
                    );
                    onClose();
                  },
                  onError: (error) => toast.error(error.message),
                })
              }
            >
              <Trash2 className="size-4" />
              Remove
            </Button>
          ) : null}
          <div className="ml-auto flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button disabled={!valid || save.isPending} onClick={submit}>
              {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {isNew ? "Add to knowledge base" : "Save new version"}
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function CategoryPicker({
  value,
  onChange,
  disabled,
}: {
  value: SourceType;
  onChange: (type: SourceType) => void;
  disabled?: boolean;
}) {
  const words = useWording();
  // Keep showing a category this business is no longer offered.
  const types = SOURCE_TYPES.filter((type) => !words.types || words.types.includes(type) || type === value);
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium text-slate-700">Category</span>
      <div className="grid grid-cols-3 gap-2">
        {types.map((option) => {
          const meta = SOURCE_META[option];
          const Icon = meta.icon;
          return (
            <button
              key={option}
              type="button"
              disabled={disabled}
              onClick={() => onChange(option)}
              className={cn(
                "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition",
                value === option
                  ? "border-indigo-300 bg-indigo-50 text-indigo-800 ring-2 ring-indigo-100"
                  : "border-slate-200 text-slate-600 hover:border-slate-300",
              )}
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="truncate">{words.labels[option] ?? meta.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function formatSize(bytes: number | null): string {
  if (!bytes) return "";
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** "Room_Rates-2026.pdf" → "Room Rates 2026". */
function titleFromFileName(name: string): string {
  return name
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

/** Upload a new document, or (with `replacing`) a new file for an existing one. */
function UploadForm({
  slug,
  replacing,
  onClose,
}: {
  slug: string;
  replacing: { externalKey: string; title: string; type: SourceType } | null;
  onClose: () => void;
}) {
  const { upload } = useSourceActions(slug);
  const words = useWording();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState(replacing?.title ?? "");
  const [type, setType] = useState<SourceType>(replacing?.type ?? "other");
  const [error, setError] = useState<string | null>(null);

  function pick(next: File | null) {
    setError(null);
    if (!next) return setFile(null);
    if (!/\.(pdf|docx|txt|md|markdown)$/i.test(next.name)) {
      setFile(null);
      return setError(
        /\.doc$/i.test(next.name)
          ? "Old Word .doc files are not supported. Save it as .docx or PDF first."
          : "Upload a PDF, Word (.docx), .txt or .md file.",
      );
    }
    if (next.size > KB_DOCUMENT_MAX_BYTES) {
      setFile(null);
      return setError("Documents must be 20 MB or smaller.");
    }
    setFile(next);
    if (!title.trim()) setTitle(titleFromFileName(next.name));
  }

  function submit() {
    if (!file) return;
    upload.mutate(
      {
        file,
        title: title.trim(),
        type,
        ...(replacing ? { key: replacing.externalKey, replace: true } : {}),
      },
      {
        onSuccess: (result) => {
          if (result.status === "reused") toast("This file is already live");
          else toast.success("Uploaded · reading the document now");
          onClose();
        },
        onError: (failure) => setError(failure.message),
      },
    );
  }

  const valid = Boolean(file) && title.trim().length >= 3;

  return (
    <>
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            pick(event.dataTransfer.files[0] ?? null);
          }}
          className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 px-6 py-8 text-center transition hover:border-indigo-300 hover:bg-indigo-50/40"
        >
          <FileUp className="size-7 text-indigo-500" />
          {file ? (
            <>
              <span className="font-medium text-slate-900">{file.name}</span>
              <span className="text-xs text-slate-500">{formatSize(file.size)} · click to choose another</span>
            </>
          ) : (
            <>
              <span className="font-medium text-slate-900">
                {replacing ? "Choose the new file" : "Drop a file here, or click to choose"}
              </span>
              <span className="text-xs text-slate-500">PDF, Word (.docx), .txt or .md · up to 20 MB</span>
            </>
          )}
        </button>
        <input
          ref={input}
          type="file"
          accept={KB_DOCUMENT_ACCEPT}
          className="hidden"
          onChange={(event) => pick(event.target.files?.[0] ?? null)}
        />
        {error ? (
          <p className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <CircleAlert className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        ) : null}
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate-700">Title</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={words.uploadPlaceholder}
            className="field"
          />
        </label>
        <CategoryPicker value={type} onChange={setType} />
        <p className="text-xs text-slate-500">
          {words.uploadHint} Scanned PDFs (pictures of pages) have no text to read; upload the original document instead.
        </p>
      </div>
      <div className="flex justify-end gap-2 border-t bg-slate-50/80 px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={!valid || upload.isPending} onClick={submit}>
          {upload.isPending ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
          {replacing ? "Replace file" : "Upload"}
        </Button>
      </div>
    </>
  );
}

/** An uploaded document: its extracted text (read-only), download, replace, retry, remove. */
function DocumentView({
  slug,
  source,
  editable,
  onClose,
}: {
  slug: string;
  source: KbSourceDetail;
  editable: boolean;
  onClose: () => void;
}) {
  const { retire } = useSourceActions(slug);
  const [replacing, setReplacing] = useState(false);
  const [editingText, setEditingText] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const file = source.file;
  // Text exists to edit once the document has been read.
  const textReady = source.bodySource !== "pending" && Boolean(source.body) && source.status !== "processing";

  if (editingText) {
    return <DocumentTextForm slug={slug} source={source} onCancel={() => setEditingText(false)} onClose={onClose} />;
  }

  if (replacing) {
    return (
      <UploadForm
        slug={slug}
        replacing={{
          externalKey: source.externalKey,
          title: source.title,
          type: source.type,
        }}
        onClose={onClose}
      />
    );
  }

  return (
    <>
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <FailureBanner slug={slug} source={source} editable={editable} />
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">
          <FileText className="size-5 text-indigo-500" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{file?.name ?? source.title}</p>
            <p className="text-xs text-slate-500">
              {[
                file?.kind === "markdown" ? "Text" : file?.kind?.toUpperCase(),
                formatSize(file?.size ?? null),
                `v${source.version}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {source.textEdited ? (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-amber-700">
                <PenLine className="size-3" />
                Edited since upload. The download is the original file.
              </p>
            ) : null}
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={downloading}
            onClick={() => {
              setDownloading(true);
              downloadSourceFile(slug, source.externalKey, file?.name ?? `${source.externalKey}`)
                .catch((error: Error) => toast.error(error.message))
                .finally(() => setDownloading(false));
            }}
          >
            {downloading ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
            Download
          </Button>
        </div>
        <div className="space-y-1.5">
          <span className="text-sm font-medium text-slate-700">What the assistant read</span>
          {source.bodySource === "pending" || !source.body ? (
            <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
              {source.status === "failed" ? "No text could be extracted." : "Reading the document…"}
            </p>
          ) : (
            <pre className="max-h-[28rem] overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 font-sans text-sm leading-relaxed text-slate-700">
              {source.body}
            </pre>
          )}
        </div>
      </div>
      {editable ? (
        <div className="flex items-center gap-2 border-t bg-slate-50/80 px-6 py-4">
          <Button
            variant="ghost"
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            disabled={retire.isPending}
            onClick={() =>
              retire.mutate(source.externalKey, {
                onSuccess: () => {
                  toast("Removed from the knowledge base");
                  onClose();
                },
                onError: (error) => toast.error(error.message),
              })
            }
          >
            <Trash2 className="size-4" />
            Remove
          </Button>
          <div className="ml-auto flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            {textReady ? (
              <Button variant="outline" onClick={() => setEditingText(true)}>
                <PenLine className="size-4" />
                Edit text
              </Button>
            ) : null}
            <Button onClick={() => setReplacing(true)}>
              <FileUp className="size-4" />
              Replace file
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Corrects the text read from an uploaded document. The file itself is kept. */
function DocumentTextForm({
  slug,
  source,
  onCancel,
  onClose,
}: {
  slug: string;
  source: KbSourceDetail;
  onCancel: () => void;
  onClose: () => void;
}) {
  const { editText } = useSourceActions(slug);
  const words = useWording();
  const [title, setTitle] = useState(source.title);
  const [type, setType] = useState<SourceType>(source.type);
  const [body, setBody] = useState(source.body);
  const valid = title.trim().length >= 3 && body.trim().length >= 20;

  function submit() {
    editText.mutate(
      { key: source.externalKey, type, title: title.trim(), body: body.trim() },
      {
        onSuccess: (result) => {
          savedToast(result);
          onClose();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  return (
    <>
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
          The assistant will answer from the text below. The original file stays downloadable. Replacing the file later
          reads the new file and drops these edits.
        </p>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate-700">Title</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={words.titlePlaceholder}
            className="field"
          />
        </label>
        <CategoryPicker value={type} onChange={setType} disabled={false} />
        <label className="block space-y-1.5">
          <span className="flex items-center justify-between text-sm font-medium text-slate-700">
            Text
            <span className="text-xs font-normal text-slate-400">{body.length.toLocaleString()} characters</span>
          </span>
          <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={18} className="field" />
        </label>
      </div>
      <div className="flex items-center gap-2 border-t bg-slate-50/80 px-6 py-4">
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={onCancel} disabled={editText.isPending}>
            Cancel
          </Button>
          <Button disabled={!valid || editText.isPending} onClick={submit}>
            {editText.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Save new version
          </Button>
        </div>
      </div>
    </>
  );
}
