"use client";

import { Check, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ApiError } from "@/lib/api";
import { mediaSrc } from "@/lib/config";
import { fillChanges, fillPatch, missingDetails, type FillChange } from "@/lib/photo-fill";
import { PHOTOS_READ, useProductActions, type Product, type ProductSetup } from "@/lib/products";

type Step = "choose" | "reading" | "review" | "saving" | "done";

interface Suggestion {
  product: Product;
  changes: FillChange[];
  /** Ids of the changes the owner keeps. */
  kept: string[];
}

const PARALLEL = 3;
const count = (number: number, word: string) => `${number} ${word}${number === 1 ? "" : "s"}`;

/** Photos of several products read at once; only empty details are suggested. */
export function FillDetailsSheet({
  slug,
  setup,
  products,
  onClose,
}: {
  slug: string;
  setup: ProductSetup;
  /** The products on the page the owner is looking at. */
  products: Product[];
  onClose: () => void;
}) {
  const actions = useProductActions(slug);
  const typeOf = (product: Product) => setup.types.find((type) => type.id === product.type);
  const candidates = products
    .filter((product) => product.photos.length)
    .map((product) => ({ product, missing: missingDetails(product, typeOf(product)) }))
    .filter(({ missing }) => missing.length);

  const [step, setStep] = useState<Step>("choose");
  const [selected, setSelected] = useState<string[]>([]);
  const [done, setDone] = useState(0);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [stopped, setStopped] = useState<string | null>(null);
  const [saved, setSaved] = useState(0);

  async function read() {
    setStep("reading");
    setDone(0);
    setStopped(null);
    const queue = candidates.filter(({ product }) => selected.includes(product.id)).map(({ product }) => product);
    const found = new Map<string, Suggestion>();
    let limit: string | null = null;
    const worker = async () => {
      for (let product = queue.shift(); product && !limit; product = queue.shift()) {
        try {
          const seen = await actions.readPhotos.mutateAsync({
            photoFileIds: product.photos.slice(0, PHOTOS_READ).map((photo) => photo.fileId),
            type: product.type,
          });
          const changes = fillChanges(product, typeOf(product), seen);
          if (changes.length) {
            found.set(product.id, { product, changes, kept: changes.map((change) => change.id) });
          }
        } catch (error) {
          // Today's reads are used up: what was read so far can still be saved.
          if (error instanceof ApiError && error.status === 429) limit = error.message;
        }
        setDone((now) => now + 1);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    setStopped(limit);
    setSuggestions(products.flatMap((product) => (found.has(product.id) ? [found.get(product.id) as Suggestion] : [])));
    setStep("review");
  }

  async function save() {
    setStep("saving");
    let updated = 0;
    for (const suggestion of suggestions) {
      const chosen = suggestion.changes.filter((change) => suggestion.kept.includes(change.id));
      if (!chosen.length) continue;
      try {
        await actions.update.mutateAsync({ id: suggestion.product.id, patch: fillPatch(suggestion.product, chosen) });
        updated += 1;
      } catch (error) {
        toast.error(`${suggestion.product.code}: ${(error as Error).message}`);
      }
    }
    setSaved(updated);
    setStep("done");
  }

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  const busy = step === "reading" || step === "saving";
  const keptCount = suggestions.filter((suggestion) => suggestion.kept.length).length;

  return (
    <Sheet open onOpenChange={(open) => (open || busy ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader className="border-b px-5 py-4 pr-14">
          <SheetTitle className="text-lg">Fill details from photos</SheetTitle>
          <SheetDescription>
            Only empty details are suggested. Names, prices and stock never change. You check each one before saving.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {step === "choose" ? (
            candidates.length ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm text-slate-600">
                    Products on this page with photos and empty details. Each one uses one of today&apos;s 100 photo reads.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelected(selected.length ? [] : candidates.map(({ product }) => product.id))}
                  >
                    {selected.length ? "Clear" : "Tick all"}
                  </Button>
                </div>
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {candidates.map(({ product, missing }) => (
                    <li key={product.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5">
                        <input
                          type="checkbox"
                          checked={selected.includes(product.id)}
                          onChange={() => setSelected((now) => toggle(now, product.id))}
                        />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={mediaSrc(product.photos[0].url)} alt="" className="size-10 rounded-md object-cover" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-slate-800">
                            <span className="font-mono text-xs text-slate-500">{product.code}</span> {product.name}
                          </span>
                          <span className="block truncate text-xs text-slate-500">Empty: {missing.join(", ")}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="py-10 text-center text-sm text-slate-500">
                Every product on this page with photos has its details filled.
              </p>
            )
          ) : null}

          {step === "reading" || step === "saving" ? (
            <p className="flex items-center justify-center gap-2 py-10 text-sm text-slate-600">
              <Loader2 className="size-4 animate-spin" />
              {step === "reading" ? `Reading ${done} of ${selected.length}…` : "Saving…"}
            </p>
          ) : null}

          {step === "review" ? (
            <>
              {stopped ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{stopped}</p> : null}
              {!suggestions.length ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  The photos showed nothing new for the empty details.
                </p>
              ) : null}
              {suggestions.map((suggestion, index) => (
                <section key={suggestion.product.id} className="space-y-2 rounded-xl border border-slate-200 p-4">
                  <p className="text-sm font-medium text-slate-800">
                    <span className="font-mono text-xs text-slate-500">{suggestion.product.code}</span>{" "}
                    {suggestion.product.name}
                  </p>
                  {suggestion.changes.map((change) => (
                    <label key={change.id} className="flex cursor-pointer items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={suggestion.kept.includes(change.id)}
                        onChange={() =>
                          setSuggestions((now) =>
                            now.map((item, at) => (at === index ? { ...item, kept: toggle(item.kept, change.id) } : item)),
                          )
                        }
                      />
                      <span>
                        <span className="text-slate-500">{change.label}: </span>
                        <span className="text-slate-800">{change.value}</span>
                      </span>
                    </label>
                  ))}
                </section>
              ))}
            </>
          ) : null}

          {step === "done" ? (
            <p className="flex items-center justify-center gap-2 py-10 text-sm text-emerald-800">
              <Check className="size-4" /> {count(saved, "product")} updated.
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-3 border-t bg-slate-50/60 px-5 py-4">
          {step === "choose" || step === "review" || step === "done" ? (
            <Button variant={step === "done" ? "default" : "ghost"} onClick={onClose}>
              {step === "done" ? "Done" : "Cancel"}
            </Button>
          ) : null}
          {step === "choose" && candidates.length ? (
            <Button disabled={!selected.length} onClick={() => void read()}>
              <Sparkles className="size-4" />
              Read {count(selected.length, "product")}
            </Button>
          ) : null}
          {step === "review" && suggestions.length ? (
            <Button disabled={!keptCount} onClick={() => void save()}>
              Save {count(keptCount, "product")}
            </Button>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
