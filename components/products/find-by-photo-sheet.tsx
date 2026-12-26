"use client";

import { ImageIcon, ImageUp, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { mediaSrc } from "@/lib/config";
import { findByPhoto, type PhotoFind } from "@/lib/products";
import { cn } from "@/lib/utils";

/** As many products as the assistant shows a customer for one photo. */
const CUSTOMER_SEES = 3;

const SAID: Record<PhotoFind["match"], string> = {
  sure: "A customer sending this photo gets this product's card.",
  similar: "A customer sending this photo is shown these to pick from.",
  none: "Nothing is close: a customer sending this photo is told the shop will check, and you get a note.",
};

/** Try a photo as a customer would send it, and see what they would be shown. */
export function FindByPhotoSheet({ slug, onClose }: { slug: string; onClose: () => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const [found, setFound] = useState<PhotoFind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  // The local preview is let go when the sheet closes.
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  async function search(picked: File) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = URL.createObjectURL(picked);
    setPreview(previewRef.current);
    setFound(null);
    setError(null);
    setBusy(true);
    try {
      setFound(await findByPhoto(slug, picked));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The photo couldn't be searched.");
    } finally {
      setBusy(false);
    }
  }

  function take(files: FileList | null | undefined) {
    const picked = Array.from(files ?? []).find((candidate) => candidate.type.startsWith("image/"));
    if (picked) void search(picked);
    else if (files?.length) setError("Choose a photo (JPEG, PNG or WebP).");
  }

  const close = found?.items.filter((item) => item.closeness !== "far") ?? [];
  // What the customer gets: one card when sure, up to 3 to pick from otherwise.
  const seen = found?.match === "sure" ? 1 : CUSTOMER_SEES;
  const shown = close.slice(0, seen);
  const alsoClose = close.slice(seen);

  return (
    <Sheet open onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b px-5 py-4 pr-14">
          <SheetTitle className="text-lg">Find by photo</SheetTitle>
          <SheetDescription>
            Try a photo or screenshot the way a customer would send it. The photo is not saved.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <button
            type="button"
            disabled={busy}
            onClick={() => picker.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              take(event.dataTransfer.files);
            }}
            className={cn(
              "flex w-full items-center gap-4 rounded-xl border-2 border-dashed border-slate-200 p-4 text-left text-sm font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40",
              dragging && "border-indigo-400 bg-indigo-50",
            )}
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview, not a served image
              <img src={preview} alt="The photo searched" className="size-20 shrink-0 rounded-lg object-cover" />
            ) : (
              <span className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-slate-100">
                <ImageUp className="size-6 text-slate-400" aria-hidden />
              </span>
            )}
            <span>{preview ? "Try another photo" : "Choose or drop a photo"}</span>
          </button>
          <input
            ref={picker}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(event) => {
              take(event.target.files);
              event.target.value = "";
            }}
          />

          {busy ? (
            <p className="flex items-center gap-2 text-sm text-slate-600" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Looking through your products…
            </p>
          ) : null}
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          {found ? (
            <section className="space-y-3" aria-live="polite">
              <p className="text-sm text-slate-600">{SAID[found.match]}</p>
              <MatchList items={shown} />
              {alsoClose.length ? (
                <>
                  <p className="pt-2 text-xs font-medium text-slate-500">Also close, not shown to the customer</p>
                  <MatchList items={alsoClose} />
                </>
              ) : null}
              {found.match === "none" && found.items[0] ? (
                <p className="text-xs text-slate-500">
                  Closest was {found.items[0].code} ({found.items[0].name}), not close enough to show.
                </p>
              ) : null}
            </section>
          ) : null}
        </div>

        <div className="border-t px-5 py-3">
          <Button variant="outline" className="w-full" onClick={onClose}>
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function MatchList({ items }: { items: PhotoFind["items"] }) {
  if (!items.length) return null;
  return (
    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-3 px-3 py-2.5">
          {item.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- product photos come from the API
            <img src={mediaSrc(item.photoUrl)} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
          ) : (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-slate-100">
              <ImageIcon className="size-5 text-slate-400" aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
            <p className="text-xs text-slate-500">{item.code}</p>
          </div>
          <Pill tone={item.closeness === "same" ? "emerald" : "amber"}>
            {item.closeness === "same" ? "Very close" : "Similar"}
          </Pill>
        </li>
      ))}
    </ul>
  );
}
