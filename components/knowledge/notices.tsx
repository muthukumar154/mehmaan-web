"use client";

import { BellRing, CalendarClock, Loader2, Pencil, Plus, Square, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useHotel } from "@/components/shell/hotel-context";
import { Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { industryOf } from "@/lib/industry";
import { useNoticeActions, useNotices, type KbNotice, type NoticeState } from "@/lib/workspace";
import { WORDING } from "./wording";

/**
 * Hotel notices: short, time-limited facts ("pool closed until Friday") that
 * the assistant reads before the knowledge base and that override it.
 */

const STATE_META: Record<NoticeState, { label: string; tone: "emerald" | "indigo" | "slate" }> = {
  live: { label: "Live", tone: "emerald" },
  scheduled: { label: "Scheduled", tone: "indigo" },
  ended: { label: "Ended", tone: "slate" },
  off: { label: "Off", tone: "slate" },
};

/** "2026-12-05" in the browser's day, for <input type="date">. */
function dayInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function dayLabel(iso: string | null): string {
  return iso
    ? new Date(iso).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
      })
    : "";
}

function windowLabel(notice: KbNotice): string {
  const from = dayLabel(notice.effectiveFrom);
  const to = dayLabel(notice.effectiveTo);
  if (from && to) return `${from} – ${to}`;
  if (to) return `Until ${to}`;
  if (from) return `From ${from}`;
  return "Until you end it";
}

export function NoticesPanel({ slug, editable }: { slug: string; editable: boolean }) {
  const words = WORDING[industryOf(useHotel().hotel)].notices;
  const { data, isPending } = useNotices(slug);
  const [editing, setEditing] = useState<KbNotice | "new" | null>(null);
  const notices = data?.notices ?? [];
  const limit = data?.limit ?? 3;
  const open = notices.filter((notice) => notice.state === "live" || notice.state === "scheduled");
  // Ended notices are history: show the few most recent only.
  const ended = notices.filter((notice) => notice.state === "ended" || notice.state === "off").slice(0, 3);
  const full = open.length >= limit;

  return (
    <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-700">
          <BellRing className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-slate-900">Notices</p>
          <p className="text-sm text-slate-500">
            {words.description} {open.length}/{limit} in use.
          </p>
        </div>
        {editable ? (
          <Button
            variant="outline"
            disabled={full}
            title={full ? `End or delete a notice first (limit ${limit}).` : undefined}
            onClick={() => setEditing("new")}
          >
            <Plus className="size-4" />
            Add notice
          </Button>
        ) : null}
      </div>

      {isPending ? (
        <Skeleton className="mt-4 h-16 rounded-xl" />
      ) : open.length || ended.length ? (
        <ul className="mt-4 divide-y divide-slate-100">
          {[...open, ...ended].map((notice) => (
            <NoticeRow
              key={notice.id}
              slug={slug}
              notice={notice}
              editable={editable}
              onEdit={() => setEditing(notice)}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
          No notices. Add one when something changes for a few days.
        </p>
      )}

      <NoticeSheet slug={slug} notice={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

function NoticeRow({
  slug,
  notice,
  editable,
  onEdit,
}: {
  slug: string;
  notice: KbNotice;
  editable: boolean;
  onEdit: () => void;
}) {
  const { end, remove } = useNoticeActions(slug);
  const [confirming, setConfirming] = useState(false);
  const meta = STATE_META[notice.state];
  const running = notice.state === "live" || notice.state === "scheduled";

  return (
    <li className="flex flex-wrap items-start gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-slate-900">{notice.title}</p>
          <Pill tone={meta.tone}>{meta.label}</Pill>
          <span className="flex items-center gap-1 text-xs text-slate-500">
            <CalendarClock className="size-3.5" />
            {windowLabel(notice)}
          </span>
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-slate-600">{notice.body}</p>
      </div>
      {editable ? (
        <div className="flex shrink-0 gap-1">
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <Pencil className="size-3.5" />
            Edit
          </Button>
          {running ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={end.isPending}
              onClick={() =>
                end.mutate(notice.id, {
                  onSuccess: () => toast("Notice ended"),
                  onError: (error) => toast.error(error.message),
                })
              }
            >
              <Square className="size-3.5" />
              End now
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            disabled={remove.isPending}
            onBlur={() => setConfirming(false)}
            onClick={() => {
              // Two clicks: the first arms the delete.
              if (!confirming) {
                setConfirming(true);
                return;
              }
              remove.mutate(notice.id, {
                onSuccess: () => toast("Notice deleted"),
                onError: (error) => toast.error(error.message),
              });
            }}
          >
            <Trash2 className="size-3.5" />
            {confirming ? "Click to delete" : "Delete"}
          </Button>
        </div>
      ) : null}
    </li>
  );
}

function NoticeSheet({
  slug,
  notice,
  onClose,
}: {
  slug: string;
  notice: KbNotice | "new" | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={notice !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-md">
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle className="text-lg">{notice === "new" ? "Add notice" : "Edit notice"}</SheetTitle>
          <SheetDescription>
            The assistant treats a live notice as more current than anything else it knows.
          </SheetDescription>
        </SheetHeader>
        {notice ? (
          <NoticeForm
            key={notice === "new" ? "new" : `${notice.id}:${notice.updatedAt}`}
            slug={slug}
            notice={notice === "new" ? null : notice}
            onClose={onClose}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function NoticeForm({ slug, notice, onClose }: { slug: string; notice: KbNotice | null; onClose: () => void }) {
  const words = WORDING[industryOf(useHotel().hotel)].notices;
  const { create, update } = useNoticeActions(slug);
  const [title, setTitle] = useState(notice?.title ?? "");
  const [body, setBody] = useState(notice?.body ?? "");
  const [from, setFrom] = useState(dayInput(notice?.effectiveFrom ?? null));
  const [to, setTo] = useState(dayInput(notice?.effectiveTo ?? null));
  const pending = create.isPending || update.isPending;
  const datesValid = !from || !to || from <= to;
  const valid = title.trim().length >= 3 && body.trim().length >= 3 && datesValid;

  function submit() {
    const input = {
      title: title.trim(),
      body: body.trim(),
      effectiveFrom: from || null,
      effectiveTo: to || null,
    };
    const done = {
      onSuccess: () => {
        toast.success(notice ? "Notice updated" : "Notice added");
        onClose();
      },
      onError: (error: Error) => toast.error(error.message),
    };
    if (notice) update.mutate({ id: notice.id, ...input }, done);
    else create.mutate(input, done);
  }

  return (
    <>
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-slate-700">Title</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            placeholder={words.titlePlaceholder}
            className="field"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="flex items-center justify-between text-sm font-medium text-slate-700">
            {words.bodyLabel}
            <span className="text-xs font-normal text-slate-400">{body.length}/1000</span>
          </span>
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={1000}
            rows={5}
            placeholder={words.bodyPlaceholder}
            className="field"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate-700">Starts</span>
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="field" />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate-700">Ends (inclusive)</span>
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="field" />
          </label>
        </div>
        <p className={datesValid ? "text-xs text-slate-500" : "text-xs text-rose-600"}>
          {datesValid
            ? `Leave the start empty to begin now, and the end empty to keep it until you end it. Days are in ${words.timezone}.`
            : "The end date is before the start date."}
        </p>
      </div>
      <div className="flex justify-end gap-2 border-t bg-slate-50/80 px-6 py-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={!valid || pending} onClick={submit}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          {notice ? "Save notice" : "Add notice"}
        </Button>
      </div>
    </>
  );
}
