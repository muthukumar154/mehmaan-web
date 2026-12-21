"use client";

import { Check, Images, Loader2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { codeKey, photoMatcher, type CodedProduct } from "@/lib/photo-names";
import { uploadProductPhoto, useProductActions, useProductCodes } from "@/lib/products";

interface Picked {
  key: number;
  file: File;
  productId: string | null;
  order: number;
  /** Uploaded but not added to the product yet: kept for another try. */
  fileId?: string;
  /** One of the product's colours, shown with this photo. */
  colour?: string;
  state: "waiting" | "done" | "failed";
  reason?: string;
}

const PER_PRODUCT = 8;
const AT_ONCE = 3;
const MAX_PICKED = 500;

/** Many photos at once, matched to products by the code in the file name. */
export function BulkPhotosSheet({ slug, onClose }: { slug: string; onClose: () => void }) {
  const codes = useProductCodes(slug);
  const { addPhotos, refresh } = useProductActions(slug);
  const products = useMemo(() => codes.data ?? [], [codes.data]);
  const byId = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const picker = useRef<HTMLInputElement>(null);
  const nextKey = useRef(0);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [busy, setBusy] = useState(false);

  const waiting = picked.filter((photo) => photo.state !== "done");
  const done = picked.length - waiting.length;
  const unmatched = waiting.filter((photo) => !photo.productId);
  const groups = [...Map.groupBy(waiting.filter((photo) => photo.productId), (photo) => photo.productId as string)]
    .flatMap(([id, photos]) => {
      const product = byId.get(id);
      if (!product) return [];
      const sorted = [...photos].sort((a, b) => a.order - b.order || a.key - b.key);
      const room = Math.max(0, PER_PRODUCT - product.photos);
      return [{ product, photos: sorted.slice(0, room), extra: sorted.slice(room) }];
    })
    .sort((a, b) => a.product.code.localeCompare(b.product.code, "en", { numeric: true }));
  const ready = groups.reduce((total, group) => total + group.photos.length, 0);

  function add(files: File[]) {
    const match = photoMatcher(products);
    const room = MAX_PICKED - picked.length;
    if (files.length > room) toast.error(`Add at most ${MAX_PICKED} photos at a time.`);
    setPicked((now) => [
      ...now,
      ...files.slice(0, room).map((file) => ({
        key: nextKey.current++,
        file,
        state: "waiting" as const,
        ...match(file.name),
      })),
    ]);
  }

  const change = (key: number, patch: Partial<Picked>) =>
    setPicked((now) => now.map((photo) => (photo.key === key ? { ...photo, ...patch } : photo)));

  /** One product: upload its photos in order, then add those that arrived. */
  async function addTo(product: CodedProduct, photos: Picked[]) {
    const arrived: Array<{ key: number; fileId: string; colour?: string }> = [];
    for (const photo of photos) {
      try {
        const fileId = photo.fileId ?? (await uploadProductPhoto(slug, photo.file)).fileId;
        arrived.push({ key: photo.key, fileId, colour: photo.colour });
        change(photo.key, { fileId });
      } catch (error) {
        change(photo.key, { state: "failed", reason: (error as Error).message });
        // The first photo is the main one: later photos wait, so the order stays.
        break;
      }
    }
    if (!arrived.length) return;
    try {
      await addPhotos(
        product.id,
        arrived.map(({ fileId }) => fileId),
        arrived.flatMap(({ fileId, colour }) => (colour ? [{ fileId, colour }] : [])),
      );
      for (const { key } of arrived) change(key, { state: "done", reason: undefined });
    } catch (error) {
      for (const { key } of arrived) change(key, { state: "failed", reason: (error as Error).message });
    }
  }

  async function upload() {
    setBusy(true);
    const queue = groups.filter((group) => group.photos.length);
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        for (let group = queue.shift(); group; group = queue.shift()) await addTo(group.product, group.photos);
      }),
    );
    // Also the number of photos each product has now.
    await refresh();
    setBusy(false);
  }

  return (
    <Sheet open onOpenChange={(open) => (open || busy ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader className="border-b px-5 py-4 pr-14">
          <SheetTitle className="text-lg">Add photos</SheetTitle>
          <SheetDescription>
            Name each photo with its product code: KUR-101.jpg, KUR-101-2.jpg. Others can be matched by hand.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {codes.error ? <p className="text-sm text-destructive">{codes.error.message}</p> : null}
          <button
            type="button"
            disabled={busy || !codes.data}
            onClick={() => picker.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-200 px-4 py-8 text-sm font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40"
          >
            {codes.isPending ? <Loader2 className="size-6 animate-spin" /> : <Images className="size-6 text-slate-400" />}
            {picked.length ? "Choose more photos" : "Choose photos"}
          </button>
          <input
            ref={picker}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (files.length) add(files);
            }}
          />

          {done ? (
            <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
              <Check className="size-4" />
              {done} photo{done === 1 ? "" : "s"} added
            </p>
          ) : null}

          {unmatched.length ? (
            <section className="space-y-2">
              <h3 className="text-sm font-medium text-slate-700">Which product? ({unmatched.length})</h3>
              <p className="text-xs text-slate-500">Type the code, or leave it empty to skip the photo.</p>
              <datalist id="product-codes">
                {products.map((product) => (
                  <option key={product.id} value={product.code}>
                    {product.name}
                  </option>
                ))}
              </datalist>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {unmatched.map((photo) => (
                  <li key={photo.key} className="flex items-center gap-3 px-3 py-2">
                    <Thumbnail file={photo.file} />
                    <p className="min-w-0 flex-1 truncate text-sm text-slate-700">{photo.file.name}</p>
                    <input
                      className="field w-32! uppercase placeholder:normal-case"
                      list="product-codes"
                      placeholder="Code"
                      aria-label={`Product for ${photo.file.name}`}
                      disabled={busy}
                      onChange={(event) => {
                        const key = codeKey(event.target.value);
                        const product = products.find((item) => codeKey(item.code) === key);
                        // "KUR-10" may be the start of "KUR-101": wait for the field to be left.
                        const longer = products.some((item) => item !== product && codeKey(item.code).startsWith(key));
                        if (product && !longer) change(photo.key, { productId: product.id });
                      }}
                      onBlur={(event) => {
                        const key = codeKey(event.target.value);
                        const product = products.find((item) => codeKey(item.code) === key);
                        if (product) change(photo.key, { productId: product.id });
                      }}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {groups.length ? (
            <section className="space-y-2">
              <h3 className="text-sm font-medium text-slate-700">Matched</h3>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {groups.map(({ product, photos, extra }) => (
                  <li key={product.id} className="space-y-1 px-4 py-2.5">
                    <p className="text-sm text-slate-800">
                      <span className="font-mono text-xs text-slate-500">{product.code}</span>{" "}
                      <span className="font-medium">{product.name}</span>
                    </p>
                    <ul className="flex flex-wrap gap-1.5">
                      {photos.map((photo) => (
                        <li
                          key={photo.key}
                          title={photo.reason}
                          className={`inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
                            photo.state === "failed" ? "bg-rose-50 text-rose-800" : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          <span className="truncate">{photo.file.name}</span>
                          {product.colours?.length ? (
                            <select
                              className="max-w-28 rounded border-0 bg-white/70 px-1 py-0 text-xs"
                              aria-label={`Colour in ${photo.file.name}`}
                              disabled={busy}
                              value={photo.colour ?? ""}
                              onChange={(event) => change(photo.key, { colour: event.target.value || undefined })}
                            >
                              <option value="">Colour?</option>
                              {product.colours.map((colour) => (
                                <option key={colour} value={colour}>
                                  {colour}
                                </option>
                              ))}
                            </select>
                          ) : null}
                          <button
                            type="button"
                            disabled={busy}
                            aria-label={`Not this product: ${photo.file.name}`}
                            onClick={() => change(photo.key, { productId: null, state: "waiting", reason: undefined })}
                          >
                            <X className="size-3" />
                          </button>
                        </li>
                      ))}
                    </ul>
                    {photos.find((photo) => photo.reason) ? (
                      <p className="text-xs text-rose-800">{photos.find((photo) => photo.reason)?.reason}</p>
                    ) : null}
                    {product.colours && product.colours.length > 1 ? (
                      <p className="text-xs text-slate-500">
                        Pick the colour each photo shows, so customers asking for one colour see the right photo. A new
                        colour is added in the product.
                      </p>
                    ) : null}
                    {extra.length ? (
                      <p className="text-xs text-amber-700">
                        A product can have {PER_PRODUCT} photos. Left out: {extra.map((photo) => photo.file.name).join(", ")}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="flex items-center gap-3 border-t bg-slate-50/60 px-5 py-4">
          <p className="min-w-0 flex-1 text-xs text-slate-500" role="status">
            {busy ? `Adding photos, ${done} done. Keep this page open.` : null}
          </p>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            {done ? "Done" : "Cancel"}
          </Button>
          {ready || busy ? (
            <Button disabled={busy} onClick={() => void upload()}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {waiting.some((photo) => photo.state === "failed") ? "Try again" : `Add ${ready} photo${ready === 1 ? "" : "s"}`}
            </Button>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Thumbnail({ file }: { file: File }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={image} alt="" decoding="async" className="size-14 shrink-0 rounded-lg bg-slate-100 object-cover" />;
}
