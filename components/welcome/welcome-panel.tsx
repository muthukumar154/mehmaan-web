"use client";

import { FileText, Loader2, Trash2, Upload } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { Field, SaveBar, ToggleRow } from "@/components/admin/form";
import { Panel } from "@/components/shell/page";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  useHotelSettings,
  useSaveSettings,
  useWelcomeMedia,
  useWelcomeMediaActions,
  type HotelSettings,
  type WelcomeMedia,
} from "@/lib/workspace";

/**
 * The welcome message: text, one photo / MP4 / PDF, and the switch that sends
 * it to new WhatsApp and Instagram guests. Shared by Settings (hotel owner)
 * and the admin console's Agent tab.
 */
export function WelcomePanel({ slug, editable }: { slug: string; editable: boolean }) {
  const { data: settings } = useHotelSettings(slug);
  if (!settings) {
    return (
      <Panel title="Welcome message" description="Sent to new guests before the first answer.">
        <div className="p-5">
          <Skeleton className="h-32 w-full" />
        </div>
      </Panel>
    );
  }
  return <WelcomeForm key={JSON.stringify(settings.persona)} settings={settings} editable={editable} />;
}

function WelcomeForm({ settings, editable }: { settings: HotelSettings; editable: boolean }) {
  const save = useSaveSettings(settings.slug);
  const welcome = useWelcomeMedia(settings.slug).data;
  const media = welcome?.media ?? null;
  const buttons = welcome?.buttons ?? ["Book a room"];
  const initial = {
    greeting: settings.persona.greeting ?? "",
    welcomeEnabled: settings.persona.welcomeEnabled === true,
  };
  const [form, setForm] = useState(initial);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const text =
    form.greeting.trim() ||
    `Hi! I'm ${settings.persona.agentName}, the virtual assistant for ${settings.name}. How can I help with your stay?`;

  function submit() {
    save.mutate(
      { persona: { greeting: form.greeting, welcomeEnabled: form.welcomeEnabled } },
      { onSuccess: () => toast.success("Welcome message saved"), onError: (error) => toast.error(error.message) },
    );
  }

  return (
    <Panel
      title="Welcome message"
      description="New guests get this first on WhatsApp and Instagram, then the answer to what they asked. The website chat shows it as its greeting."
    >
      <div className="grid gap-6 p-5 lg:grid-cols-[1fr_260px]">
        <fieldset disabled={!editable} className="space-y-4">
          <Field label="Welcome text" hint="Leave empty for a default line with the assistant's and hotel's name.">
            <textarea
              className="field"
              rows={3}
              maxLength={500}
              value={form.greeting}
              onChange={(event) => setForm({ ...form, greeting: event.target.value })}
              placeholder={`Namaste! Welcome to ${settings.name}…`}
            />
          </Field>
          <WelcomeMediaField slug={settings.slug} media={media} editable={editable} />
          <div className="rounded-xl border border-slate-200">
            <ToggleRow
              title="Send welcome to new guests"
              description="A new guest's first message gets the welcome (with its photo, video or PDF) first, then the answer. A plain “hi” gets just the welcome. Sent once per guest."
              checked={form.welcomeEnabled}
              onChange={(welcomeEnabled) => setForm({ ...form, welcomeEnabled })}
              disabled={!editable}
            />
          </div>
        </fieldset>

        <div className="h-fit space-y-2 rounded-2xl bg-[#e9e3da] p-3">
          <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Preview</p>
          <div className="max-w-[95%] overflow-hidden rounded-xl rounded-tl-sm bg-white shadow-sm">
            {media ? <PreviewMedia media={media} /> : null}
            <p className="whitespace-pre-wrap px-3 py-2 text-[13px] leading-relaxed text-slate-800">{text}</p>
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {buttons.map((title) => (
                <p key={title} className="py-1.5 text-center text-[13px] font-medium text-teal-700">
                  {title}
                </p>
              ))}
            </div>
          </div>
          <p className="px-1 text-[11px] text-slate-500">
            Buttons: Book a room + your catalogue categories (edit them in Content). More than 3 show as a list on
            WhatsApp.
          </p>
          {!form.welcomeEnabled ? (
            <p className="px-1 text-[11px] text-slate-500">Off: WhatsApp and Instagram guests don’t get it.</p>
          ) : null}
        </div>
      </div>
      {editable ? <SaveBar dirty={dirty} saving={save.isPending} onSave={submit} onReset={() => setForm(initial)} /> : null}
    </Panel>
  );
}

const ACCEPT = "image/jpeg,image/png,video/mp4,application/pdf";
const KIND_LABEL: Record<WelcomeMedia["kind"], string> = { image: "Photo", video: "Video", pdf: "PDF" };

/** Saved right away on upload or remove, separate from the Save button. */
function WelcomeMediaField({
  slug,
  media,
  editable,
}: {
  slug: string;
  media: WelcomeMedia | null;
  editable: boolean;
}) {
  const { upload, remove } = useWelcomeMediaActions(slug);
  const busy = upload.isPending || remove.isPending;

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    upload.mutate(file, {
      onSuccess: () => toast.success("Welcome media saved"),
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-slate-800">Photo, video or PDF</p>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-slate-300 p-3">
        {media ? (
          <>
            <Thumb media={media} className="size-14 rounded-lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-900">{media.name}</p>
              <p className="text-xs text-slate-500">{KIND_LABEL[media.kind]}</p>
            </div>
          </>
        ) : (
          <p className="flex-1 text-sm text-slate-500">None: the welcome is text only.</p>
        )}
        {editable ? (
          <div className="flex gap-2">
            <label
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50",
                busy && "pointer-events-none opacity-60",
              )}
            >
              {upload.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
              {media ? "Replace" : "Upload"}
              <input type="file" accept={ACCEPT} className="hidden" onChange={pick} disabled={busy} />
            </label>
            {media ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  remove.mutate(undefined, {
                    onSuccess: () => toast.success("Welcome media removed"),
                    onError: (error) => toast.error(error.message),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-60"
              >
                <Trash2 className="size-3.5" />
                Remove
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      <p className="text-xs text-slate-500">JPEG/PNG up to 5 MB, MP4 up to 16 MB, or PDF up to 20 MB.</p>
    </div>
  );
}

function Thumb({ media, className }: { media: WelcomeMedia; className?: string }) {
  if (media.kind === "image") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={media.url} alt="" className={cn("object-cover", className)} />;
  }
  if (media.kind === "video") {
    return <video src={media.url} muted playsInline preload="metadata" className={cn("bg-black object-cover", className)} />;
  }
  return (
    <span className={cn("grid place-items-center bg-rose-50 text-rose-600", className)}>
      <FileText className="size-6" />
    </span>
  );
}

function PreviewMedia({ media }: { media: WelcomeMedia }) {
  if (media.kind === "pdf") {
    return (
      <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-700">
        <FileText className="size-4 shrink-0 text-rose-500" />
        <span className="truncate">{media.name}</span>
      </div>
    );
  }
  if (media.kind === "video") {
    return <video src={media.url} controls playsInline preload="metadata" className="aspect-video w-full bg-black" />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={media.url} alt="" className="aspect-video w-full object-cover" />;
}
