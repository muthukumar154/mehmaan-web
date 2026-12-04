"use client";

import {
  BedDouble,
  BookOpen,
  Building2,
  CircleHelp,
  FileText,
  Loader2,
  MapPin,
  MessageSquareQuote,
  PartyPopper,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { useDeferredValue, useState } from "react";
import { toast } from "sonner";
import { canManage, EmptyState, PageBody, PageHeader, Panel, Pill } from "@/components/shell/page";
import { useHotel } from "@/components/shell/hotel-context";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { shortTime } from "@/lib/format";
import {
  SOURCE_TYPES,
  useKbSearch,
  useSource,
  useSourceActions,
  useSources,
  type KbSource,
  type SourceType,
} from "@/lib/workspace";
import { cn } from "@/lib/utils";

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

export function Knowledge() {
  const { hotel } = useHotel();
  const { data, isPending } = useSources(hotel.slug);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [filter, setFilter] = useState<SourceType | "all">("all");
  const editable = canManage(hotel.role);

  const sources = (data?.sources ?? []).filter((source) => source.active);
  const visible = filter === "all" ? sources : sources.filter((source) => source.type === filter);
  const typesPresent = SOURCE_TYPES.filter((type) => sources.some((source) => source.type === type));
  const totalChunks = sources.reduce((sum, source) => sum + (source.chunks ?? 0), 0);

  return (
    <PageBody>
      <PageHeader
        title="Knowledge base"
        description="Everything your assistant knows about the hotel. It answers guests only from what's here."
        actions={
          editable ? (
            <Button size="lg" onClick={() => setEditing("new")} className="bg-brand shadow-lift">
              <Plus className="size-4" />
              Add knowledge
            </Button>
          ) : null
        }
      />

      <TestPanel slug={hotel.slug} />

      <div className="flex flex-wrap items-center gap-2">
        <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
          All <span className="opacity-60">{sources.length}</span>
        </FilterChip>
        {typesPresent.map((type) => (
          <FilterChip key={type} active={filter === type} onClick={() => setFilter(type)}>
            {SOURCE_META[type].label}{" "}
            <span className="opacity-60">{sources.filter((source) => source.type === type).length}</span>
          </FilterChip>
        ))}
        <p className="ml-auto text-xs text-slate-500">
          {sources.length} sources · {totalChunks} passages indexed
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
            <SourceCard key={source.externalKey} source={source} onOpen={() => setEditing(source.externalKey)} />
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState
            icon={BookOpen}
            title="Nothing here yet"
            description="Add your rooms, policies, dining and FAQs. The more the assistant knows, the less it hands over to your team."
            action={
              editable ? (
                <Button onClick={() => setEditing("new")}>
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
  const Icon = meta.icon;
  return (
    <button
      onClick={onOpen}
      className="group flex flex-col rounded-2xl border border-slate-200/70 bg-white p-5 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lift"
    >
      <div className="flex items-center justify-between">
        <span className={cn("grid size-10 place-items-center rounded-xl", meta.tone)}>
          <Icon className="size-5" />
        </span>
        <Pill>v{source.version}</Pill>
      </div>
      <p className="mt-4 line-clamp-2 font-medium text-slate-900 group-hover:text-indigo-700">{source.title}</p>
      <p className="mt-1 text-xs text-slate-500">{meta.label}</p>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400">
        <span>{source.chunks ?? "–"} passages</span>
        <span>Updated {shortTime(source.updatedAt)}</span>
      </div>
    </button>
  );
}

function TestPanel({ slug }: { slug: string }) {
  const [question, setQuestion] = useState("");
  const q = useDeferredValue(question);
  const { data, isFetching } = useKbSearch(slug, q);

  return (
    <div className="relative overflow-hidden rounded-2xl bg-night p-6 text-white shadow-lift">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" />
      <div className="relative">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Sparkles className="size-4 text-teal-300" />
          Test it like a guest
        </div>
        <p className="mt-1 text-sm text-indigo-100/70">
          Type a question and see which passages the assistant would use to answer.
        </p>
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-indigo-200/60" />
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="e.g. Is breakfast included? What time is check-out?"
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
                Nothing in the knowledge base matches. The assistant would hand this to your team.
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
  editable,
  existingKeys,
  onClose,
}: {
  slug: string;
  sourceKey: string | "new" | null;
  editable: boolean;
  existingKeys: string[];
  onClose: () => void;
}) {
  const isNew = sourceKey === "new";
  const { data: source, isPending } = useSource(slug, sourceKey && !isNew ? sourceKey : null);

  return (
    <Sheet open={sourceKey !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-xl">
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle className="text-lg">{isNew ? "Add knowledge" : editable ? "Edit knowledge" : "Knowledge"}</SheetTitle>
          <SheetDescription>
            Write it the way you&apos;d brief a new receptionist. Plain sentences work best.
          </SheetDescription>
        </SheetHeader>

        {sourceKey === null ? null : !isNew && (isPending || !source) ? (
          <div className="space-y-3 p-6">
            <Skeleton className="h-9" />
            <Skeleton className="h-64" />
          </div>
        ) : (
          // Keyed so each source (and each saved version) starts with fresh form state.
          <SourceForm
            key={isNew ? "new" : `${sourceKey}:${source?.version}`}
            slug={slug}
            sourceKey={isNew ? null : sourceKey}
            initial={
              isNew || !source
                ? { title: "", type: "faq", body: "", rebuilt: false }
                : { title: source.title, type: source.type, body: source.body, rebuilt: source.bodySource === "chunks" }
            }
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
  initial,
  editable,
  existingKeys,
  onClose,
}: {
  slug: string;
  /** Null when adding a new source. */
  sourceKey: string | null;
  initial: { title: string; type: SourceType; body: string; rebuilt: boolean };
  editable: boolean;
  existingKeys: string[];
  onClose: () => void;
}) {
  const { save, retire } = useSourceActions(slug);
  const [title, setTitle] = useState(initial.title);
  const [type, setType] = useState<SourceType>(initial.type);
  const [body, setBody] = useState(initial.body);
  const isNew = sourceKey === null;

  function submit() {
    let externalKey = sourceKey ?? keyFromTitle(title);
    if (isNew && existingKeys.includes(externalKey)) externalKey = `${externalKey}-${Date.now().toString(36)}`;
    save.mutate(
      { type, externalKey, title: title.trim(), body: body.trim() },
      {
        onSuccess: (result) => {
          toast.success(result.reused ? "No changes to save" : `Saved · ${result.chunks} passages indexed`);
          onClose();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  const valid = title.trim().length >= 3 && body.trim().length >= 20;

  return (
    <>
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate-700">Title</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={!editable}
            placeholder="e.g. Breakfast and dining hours"
            className="field"
          />
        </label>
        <div className="space-y-1.5">
          <span className="text-sm font-medium text-slate-700">Category</span>
          <div className="grid grid-cols-3 gap-2">
            {SOURCE_TYPES.map((option) => {
              const meta = SOURCE_META[option];
              const Icon = meta.icon;
              return (
                <button
                  key={option}
                  type="button"
                  disabled={!editable}
                  onClick={() => setType(option)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition",
                    type === option
                      ? "border-indigo-300 bg-indigo-50 text-indigo-800 ring-2 ring-indigo-100"
                      : "border-slate-200 text-slate-600 hover:border-slate-300",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span className="truncate">{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>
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
            placeholder={"Breakfast is served 7:00–10:30 am in the Courtyard restaurant.\nIt's included in all room rates…"}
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
