"use client";

import { Camera, ChevronLeft, ChevronRight, Loader2, Plus, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Field, ToggleRow } from "@/components/admin/form";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { mediaSrc } from "@/lib/config";
import { paiseToRupees, rupeesToPaise } from "@/lib/booking-engine";
import {
  byColour,
  byGroup,
  fullTypeName,
  uploadProductPhoto,
  useProductActions,
  type Product,
  type ProductInput,
  type ProductPhoto,
  type ProductSetup,
} from "@/lib/products";
import { Chip } from "./chip";
import { ProductTypesSheet } from "./product-types-sheet";
import { chartOf, fromDraft, SizeChartEditor, toDraft, type ChartDraft } from "./size-chart-editor";

interface ColourDraft {
  key: number;
  name: string;
  sizes: string[];
}

const sameSize = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Add or edit a product. Mount with a new key for each product. */
export function ProductSheet({
  slug,
  setup,
  product,
  onClose,
}: {
  slug: string;
  setup: ProductSetup;
  product: Product | null;
  onClose: () => void;
}) {
  // A product keeps its type after the shop stopped offering it.
  const offered = setup.types.filter((option) => option.enabled || option.id === product?.type);
  const first = offered[0] ?? setup.types[0];
  const actions = useProductActions(slug);
  const [typeId, setTypeId] = useState(product?.type ?? first.id);
  const [photos, setPhotos] = useState<ProductPhoto[]>(product?.photos ?? []);
  const [uploading, setUploading] = useState(false);
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(paiseToRupees(product?.price));
  const [offer, setOffer] = useState(paiseToRupees(product?.offerPrice));
  const [code, setCode] = useState(product?.code ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [attributes, setAttributes] = useState<Record<string, string>>(product?.attributes ?? {});
  const [active, setActive] = useState(product?.active ?? true);
  const [chart, setChart] = useState<ChartDraft | null>(product?.sizeChart.length ? toDraft(product.sizeChart) : null);
  const nextKey = useRef(1);
  const [colours, setColours] = useState<ColourDraft[]>(() =>
    product
      ? byColour(product.variants).map((group, index) => ({
          key: -index,
          name: group.colour,
          sizes: group.variants.map((variant) => variant.size),
        }))
      : [{ key: 0, name: "", sizes: first.sizes.length === 1 ? [...first.sizes] : [] }],
  );
  // By the colour's key, so a photo follows its colour when that is renamed.
  const [photoColours, setPhotoColours] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(
      (product?.photos ?? []).flatMap((photo) => {
        const colour = colours.find((item) => item.name && item.name.toLowerCase() === photo.colour?.toLowerCase());
        return colour ? [[photo.fileId, colour.key]] : [];
      }),
    ),
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [choosingTypes, setChoosingTypes] = useState(false);

  const type = offered.find((candidate) => candidate.id === typeId) ?? first;
  const saving = actions.create.isPending || actions.update.isPending || actions.remove.isPending;
  const problem = findProblem();

  function changeType(id: string) {
    const next = setup.types.find((candidate) => candidate.id === id);
    if (!next || id === typeId) return;
    setTypeId(id);
    // A saree comes in one size; don't make the owner pick it.
    if (!product) {
      setColours((now) => now.map((colour) => ({ ...colour, sizes: next.sizes.length === 1 ? [...next.sizes] : [] })));
    }
  }

  async function addPhotos(files: File[]) {
    const room = setup.limits.photos - photos.length;
    if (files.length > room) toast.error(`A product can have ${setup.limits.photos} photos.`);
    setUploading(true);
    for (const file of files.slice(0, room)) {
      try {
        const photo = await uploadProductPhoto(slug, file);
        setPhotos((now) => [...now, photo]);
      } catch (error) {
        toast.error((error as Error).message);
      }
    }
    setUploading(false);
  }

  function findProblem(): string | null {
    const full = rupeesToPaise(price);
    const reduced = rupeesToPaise(offer);
    if (name.trim().length < 2) return "Give the product a name.";
    if (!full || full < 100) return "Enter the price in rupees.";
    if (offer.trim() && !reduced) return "Enter the offer price in rupees, or leave it empty.";
    if (reduced && reduced >= full) return "The offer price must be lower than the price.";
    if (colours.some((colour) => !colour.sizes.length)) {
      return colours.length > 1 ? "Pick the sizes of every colour." : "Pick at least one size.";
    }
    if (colours.length > 1 && colours.some((colour) => !colour.name.trim())) return "Name every colour.";
    return null;
  }

  function save() {
    const known = new Set(type.fields.map((field) => field.key));
    const input: ProductInput = {
      type: type.id,
      name: name.trim(),
      description: description.trim() || null,
      price: rupeesToPaise(price) ?? 0,
      offerPrice: rupeesToPaise(offer),
      photoFileIds: photos.map((photo) => photo.fileId),
      photoColours: photos.flatMap(({ fileId }) => {
        const colour = colours.find((item) => item.key === photoColours[fileId])?.name.trim();
        return colour ? [{ fileId, colour }] : [];
      }),
      attributes: Object.fromEntries(Object.entries(attributes).filter(([key, value]) => known.has(key) && value.trim())),
      sizeChart: chart && type.chart ? fromDraft(chart) : [],
      active,
      variants: colours.flatMap((colour) => colour.sizes.map((size) => ({ colour: colour.name.trim(), size }))),
      ...(code.trim() ? { code: code.trim() } : {}),
    };
    const done = {
      onSuccess: (saved: Product) => {
        toast.success(product ? `${saved.code} saved` : `Added as ${saved.code}`);
        onClose();
      },
      onError: (error: Error) => toast.error(error.message),
    };
    if (product) actions.update.mutate({ id: product.id, patch: input }, done);
    else actions.create.mutate(input, done);
  }

  function remove() {
    if (!product) return;
    actions.remove.mutate(product.id, {
      onSuccess: () => {
        toast.success(`${product.code} deleted`);
        onClose();
      },
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <Sheet open onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        <SheetHeader className="border-b px-5 py-4 pr-14">
          <SheetTitle className="text-lg">{product ? `Edit ${product.code}` : "Add product"}</SheetTitle>
          <SheetDescription>Customers are told only what you enter here.</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <Photos
            photos={photos}
            max={setup.limits.photos}
            uploading={uploading}
            colours={colours.filter((colour) => colour.name.trim())}
            chosen={photoColours}
            onColour={(fileId, key) => setPhotoColours((now) => ({ ...now, [fileId]: key }))}
            onAdd={(files) => void addPhotos(files)}
            onChange={setPhotos}
          />

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-slate-700">Type</legend>
            {byGroup(offered).map((group, _, groups) => (
              <div key={group.label} className="space-y-1.5">
                {groups.length > 1 ? <p className="text-xs text-slate-500">{group.label}</p> : null}
                <div className="flex flex-wrap gap-2">
                  {group.types.map((option) => (
                    <Chip key={option.id} selected={option.id === type.id} onClick={() => changeType(option.id)}>
                      {option.label}
                    </Chip>
                  ))}
                </div>
              </div>
            ))}
            <p className="text-xs text-slate-500">
              Missing a type?{" "}
              <button type="button" className="font-medium text-indigo-600 hover:underline" onClick={() => setChoosingTypes(true)}>
                Change your product types
              </button>
            </p>
          </fieldset>

          <Field label="Name">
            <input
              className="field"
              value={name}
              maxLength={80}
              placeholder="e.g. Blue Anarkali kurti"
              onChange={(event) => setName(event.target.value)}
            />
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Price (₹)">
              <input
                className="field"
                inputMode="decimal"
                value={price}
                placeholder="1450"
                onChange={(event) => setPrice(event.target.value)}
              />
            </Field>
            <Field label="Offer price (₹)" hint="Optional">
              <input
                className="field"
                inputMode="decimal"
                value={offer}
                placeholder="1299"
                onChange={(event) => setOffer(event.target.value)}
              />
            </Field>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-slate-700">Colours and sizes</legend>
            {colours.map((colour) => (
              <ColourEditor
                key={colour.key}
                colour={colour}
                offered={type.sizes}
                onChange={(next) => setColours((now) => now.map((item) => (item.key === colour.key ? next : item)))}
                onRemove={
                  colours.length > 1 ? () => setColours((now) => now.filter((item) => item.key !== colour.key)) : null
                }
              />
            ))}
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                // Most colours come in the same sizes as the one before.
                setColours((now) => [
                  ...now,
                  { key: nextKey.current++, name: "", sizes: [...(now.at(-1)?.sizes ?? [])] },
                ])
              }
            >
              <Plus className="size-3.5" />
              Add another colour
            </Button>
            <p className="text-xs text-slate-500">New sizes start as in stock. Change stock from the product list.</p>
          </fieldset>

          <section className="space-y-4 border-t border-slate-100 pt-5">
            <div>
              <h3 className="text-sm font-medium text-slate-700">Details (optional)</h3>
              <p className="text-xs text-slate-500">The assistant uses these for questions like “what fabric?”.</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {type.fields.map((field) => {
                const value = attributes[field.key] ?? "";
                const change = (next: string) => setAttributes((now) => ({ ...now, [field.key]: next }));
                return (
                  <Field key={field.key} label={field.label}>
                    {field.options ? (
                      <select
                        className="field"
                        // An answer from another type's list counts as not chosen.
                        value={field.options.includes(value) ? value : ""}
                        onChange={(event) => change(event.target.value)}
                      >
                        <option value="">Not set</option>
                        {field.options.map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        className="field"
                        value={value}
                        maxLength={80}
                        onChange={(event) => change(event.target.value)}
                      />
                    )}
                  </Field>
                );
              })}
            </div>
            <Field label="Description" hint="Wash care, lining, what is in the set.">
              <textarea
                className="field min-h-20"
                maxLength={1000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </Field>
            <Field
              label="Product code"
              hint="Customers send this code to ask about the product. Put it in your posts and stories."
            >
              <input
                className="field uppercase placeholder:normal-case"
                value={code}
                maxLength={24}
                placeholder={product ? product.code : `${type.nextCode} if left empty`}
                onChange={(event) => setCode(event.target.value)}
              />
            </Field>
          </section>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            <ToggleRow
              title="Show to customers"
              description="Off: the assistant doesn't mention this product."
              checked={active}
              onChange={setActive}
            />
            {type.chart ? (
              <div>
                <ToggleRow
                  title="Own size chart"
                  description={`Off: it uses the shop's chart for this type (${fullTypeName(type).toLowerCase()}).`}
                  checked={chart !== null}
                  onChange={(on) =>
                    setChart(on ? chartOf([...new Set(colours.flatMap((colour) => colour.sizes))]) : null)
                  }
                />
                {chart ? (
                  <div className="px-4 pb-4">
                    <SizeChartEditor
                      value={chart}
                      chest={type.group === "Men"}
                      maxRows={setup.limits.sizeRows}
                      onChange={setChart}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {product ? (
            confirmDelete ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/50 p-4">
                <p className="flex-1 text-sm text-rose-900">Delete {product.name}? This can&apos;t be undone.</p>
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                  Keep it
                </Button>
                <Button variant="destructive" size="sm" onClick={remove} disabled={saving}>
                  Delete
                </Button>
              </div>
            ) : (
              <Button variant="ghost" size="sm" className="text-rose-700" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-3.5" />
                Delete product
              </Button>
            )
          ) : null}
        </div>

        <div className="flex items-center gap-3 border-t bg-slate-50/60 px-5 py-4">
          <p className="min-w-0 flex-1 text-xs text-slate-500" role="status">
            {problem}
          </p>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || uploading || problem !== null}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {product ? "Save" : "Add product"}
          </Button>
        </div>
        {/* On top of this form, so nothing typed is lost. */}
        {choosingTypes ? (
          <ProductTypesSheet slug={slug} setup={setup} onClose={() => setChoosingTypes(false)} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function Photos({
  photos,
  max,
  uploading,
  colours,
  chosen,
  onColour,
  onAdd,
  onChange,
}: {
  photos: ProductPhoto[];
  max: number;
  uploading: boolean;
  /** The named colours; with fewer than two there is nothing to choose. */
  colours: ColourDraft[];
  /** Colour key by photo. */
  chosen: Record<string, number | null>;
  onColour: (fileId: string, key: number | null) => void;
  onAdd: (files: File[]) => void;
  onChange: (photos: ProductPhoto[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const several = colours.length > 1;

  function move(index: number, by: number) {
    const next = [...photos];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  }

  return (
    <section className="space-y-2">
      <p className="text-sm font-medium text-slate-700">
        Photos <span className="font-normal text-slate-500">(customers get the first one)</span>
      </p>
      {several && photos.length ? (
        <p className="text-xs text-slate-500">
          Choose the colour each photo shows. A customer who asks for that colour gets that photo.
        </p>
      ) : null}
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((photo, index) => (
          <li key={photo.fileId} className="space-y-1.5">
            <div className="relative overflow-hidden rounded-xl ring-1 ring-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaSrc(photo.url)} alt={`Photo ${index + 1}`} className="aspect-[3/4] w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/60 p-1">
                <span className="flex gap-1">
                  {index > 0 ? (
                    <Button size="icon-xs" variant="secondary" aria-label="Move earlier" onClick={() => move(index, -1)}>
                      <ChevronLeft />
                    </Button>
                  ) : null}
                  {index < photos.length - 1 ? (
                    <Button size="icon-xs" variant="secondary" aria-label="Move later" onClick={() => move(index, 1)}>
                      <ChevronRight />
                    </Button>
                  ) : null}
                </span>
                <Button
                  size="icon-xs"
                  variant="secondary"
                  aria-label="Remove photo"
                  onClick={() => onChange(photos.filter((item) => item.fileId !== photo.fileId))}
                >
                  <X />
                </Button>
              </div>
            </div>
            {several ? (
              <select
                className="field px-2! text-xs!"
                aria-label={`Colour in photo ${index + 1}`}
                value={colours.find((colour) => colour.key === chosen[photo.fileId])?.key ?? ""}
                onChange={(event) =>
                  onColour(photo.fileId, event.target.value === "" ? null : Number(event.target.value))
                }
              >
                <option value="">Not set</option>
                {colours.map((colour) => (
                  <option key={colour.key} value={colour.key}>
                    {colour.name.trim()}
                  </option>
                ))}
              </select>
            ) : null}
          </li>
        ))}
        {photos.length < max ? (
          <li>
            <button
              type="button"
              disabled={uploading}
              onClick={() => input.current?.click()}
              className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-200 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/40"
            >
              {uploading ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}
              {uploading ? "Uploading…" : "Add photos"}
            </button>
          </li>
        ) : null}
      </ul>
      {/* On a phone this offers both the camera and the gallery. */}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length) onAdd(files);
        }}
      />
    </section>
  );
}

function ColourEditor({
  colour,
  offered,
  onChange,
  onRemove,
}: {
  colour: ColourDraft;
  offered: string[];
  onChange: (colour: ColourDraft) => void;
  onRemove: (() => void) | null;
}) {
  const [other, setOther] = useState("");
  const chosen = (size: string) => colour.sizes.some((item) => sameSize(item, size));
  const own = colour.sizes.filter((size) => !offered.some((item) => sameSize(item, size)));

  function setSizes(sizes: string[]) {
    // The usual order, whatever order they were tapped in; own sizes last.
    const rank = (size: string) => {
      const index = offered.findIndex((item) => sameSize(item, size));
      return index < 0 ? offered.length : index;
    };
    onChange({ ...colour, sizes: [...sizes].sort((a, b) => rank(a) - rank(b)) });
  }

  function addOther() {
    const size = other.trim();
    setOther("");
    if (size && !chosen(size)) setSizes([...colour.sizes, size]);
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 p-3">
      <div className="flex gap-2">
        <input
          className="field"
          value={colour.name}
          maxLength={40}
          placeholder={onRemove ? "Colour" : "Colour (optional)"}
          aria-label="Colour"
          onChange={(event) => onChange({ ...colour, name: event.target.value })}
        />
        {onRemove ? (
          <Button size="icon" variant="ghost" aria-label={`Remove ${colour.name || "colour"}`} onClick={onRemove}>
            <X />
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {[...offered, ...own].map((size) => (
          <Chip
            key={size}
            selected={chosen(size)}
            onClick={() =>
              setSizes(chosen(size) ? colour.sizes.filter((item) => !sameSize(item, size)) : [...colour.sizes, size])
            }
          >
            {size}
          </Chip>
        ))}
        <input
          className="field w-28!"
          value={other}
          maxLength={20}
          placeholder="Other size"
          aria-label="Other size"
          onChange={(event) => setOther(event.target.value)}
          onBlur={addOther}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            addOther();
          }}
        />
      </div>
    </div>
  );
}
