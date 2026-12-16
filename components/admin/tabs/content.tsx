"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  FileText,
  ImageIcon,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  TriangleAlert,
  Upload,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { EmptyState, Panel, Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  CONTENT_LIMITS,
  previewContent,
  uploadContentFile,
  useCatalogue,
  useContentActions,
  type ContentAssetView,
  type ContentCategoryView,
  type ContentItemView,
  type PreviewResult,
} from "@/lib/content";
import { cn } from "@/lib/utils";
import { Field, ToggleRow } from "../form";

/**
 * The hotel's catalogue: categories (Rooms, Restaurants, Spa…) and items with
 * a card text, details, photos and PDFs. Guests asking "show me your
 * restaurants" get these as cards on WhatsApp, Instagram and the web widget,
 * without a model call.
 */
export function ContentTab({ slug }: { slug: string }) {
  const { data, isLoading, error } = useCatalogue(slug);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />;
  if (error || !data) {
    return <EmptyState icon={TriangleAlert} title="Couldn't load the catalogue" description={error?.message ?? ""} />;
  }

  const selected = data.find((category) => category.id === selectedId) ?? data[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Categories slug={slug} categories={data} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
        {selected ? (
          <Items key={selected.id} slug={slug} category={selected} />
        ) : (
          <Panel>
            <EmptyState
              icon={LayoutGrid}
              title="No categories yet"
              description="Add a category such as Rooms, Restaurants or Spa, then add items with a photo to each."
            />
          </Panel>
        )}
      </div>
      <TestAsGuest slug={slug} />
    </div>
  );
}

// ── Categories ───────────────────────────────────────────────────────────

function Categories({
  slug,
  categories,
  selectedId,
  onSelect,
}: {
  slug: string;
  categories: ContentCategoryView[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const actions = useContentActions(slug);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ContentCategoryView | null>(null);

  function move(index: number, delta: number) {
    const ids = categories.map((category) => category.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    actions.reorder.mutate({ categoryIds: ids }, { onError: (error) => toast.error(error.message) });
  }

  return (
    <Panel
      title="Categories"
      description="What guests can browse."
      action={
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus className="size-3.5" />
          Add
        </Button>
      }
    >
      {adding ? <CategoryForm slug={slug} onDone={() => setAdding(false)} /> : null}
      {categories.length === 0 && !adding ? (
        <p className="px-5 py-6 text-center text-xs text-slate-500">No categories yet.</p>
      ) : null}
      <ul className="divide-y divide-slate-100">
        {categories.map((category, index) =>
          editing?.id === category.id ? (
            <li key={category.id}>
              <CategoryForm slug={slug} category={category} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li
              key={category.id}
              className={cn(
                "group flex items-center gap-2 px-3 py-2.5",
                category.id === selectedId ? "bg-indigo-50/70" : "hover:bg-slate-50",
              )}
            >
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onSelect(category.id)}>
                <span
                  className={cn(
                    "block truncate text-sm font-medium",
                    category.enabled ? "text-slate-900" : "text-slate-400 line-through",
                  )}
                >
                  {category.name}
                </span>
                <span className="block text-xs text-slate-500">
                  {category.items.length} item{category.items.length === 1 ? "" : "s"}
                </span>
              </button>
              <div className="flex items-center opacity-60 transition group-hover:opacity-100">
                <Button size="icon-xs" variant="ghost" aria-label="Move up" onClick={() => move(index, -1)} disabled={index === 0}>
                  <ArrowUp />
                </Button>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label="Move down"
                  onClick={() => move(index, 1)}
                  disabled={index === categories.length - 1}
                >
                  <ArrowDown />
                </Button>
                <Button size="icon-xs" variant="ghost" aria-label="Edit category" onClick={() => setEditing(category)}>
                  <Pencil />
                </Button>
              </div>
            </li>
          ),
        )}
      </ul>
    </Panel>
  );
}

function CategoryForm({
  slug,
  category,
  onDone,
}: {
  slug: string;
  category?: ContentCategoryView;
  onDone: () => void;
}) {
  const actions = useContentActions(slug);
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [enabled, setEnabled] = useState(category?.enabled ?? true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const saving = actions.createCategory.isPending || actions.updateCategory.isPending;

  function save() {
    const trimmed = name.trim();
    if (trimmed.length < 2) return toast.error("Give the category a name.");
    const done = { onSuccess: onDone, onError: (error: Error) => toast.error(error.message) };
    if (category) {
      actions.updateCategory.mutate(
        { id: category.id, name: trimmed, description: description.trim() || null, enabled },
        done,
      );
    } else {
      actions.createCategory.mutate({ name: trimmed, description: description.trim() || null }, done);
    }
  }

  function remove() {
    if (!category) return;
    if (!confirmDelete) return setConfirmDelete(true);
    actions.deleteCategory.mutate(category.id, {
      onSuccess: () => {
        toast.success(`${category.name} deleted`);
        onDone();
      },
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <div className="space-y-3 border-b border-slate-100 bg-slate-50/60 p-4">
      <Field label="Name">
        <input
          className="field"
          value={name}
          maxLength={CONTENT_LIMITS.categoryName}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Restaurants"
          autoFocus
        />
      </Field>
      <Field label="Intro (optional)" hint="Shown above the cards.">
        <textarea
          className="field"
          rows={2}
          value={description}
          maxLength={CONTENT_LIMITS.categoryDescription}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Three restaurants, from all-day dining to a rooftop grill."
        />
      </Field>
      {category ? (
        <label className="flex items-center justify-between text-sm text-slate-700">
          Shown to guests
          <Switch checked={enabled} onCheckedChange={(value) => setEnabled(Boolean(value))} aria-label="Shown to guests" />
        </label>
      ) : null}
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
          {category ? "Save" : "Add category"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone} disabled={saving}>
          Cancel
        </Button>
        {category ? (
          <Button
            size="sm"
            variant={confirmDelete ? "destructive" : "ghost"}
            className="ml-auto"
            onClick={remove}
            disabled={actions.deleteCategory.isPending}
          >
            <Trash2 className="size-3.5" />
            {confirmDelete ? `Delete with ${category.items.length} item(s)?` : "Delete"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

// ── Items ────────────────────────────────────────────────────────────────

function Items({ slug, category }: { slug: string; category: ContentCategoryView }) {
  const actions = useContentActions(slug);
  const [open, setOpen] = useState<ContentItemView | "new" | null>(null);
  const shown = category.items.filter((item) => item.enabled);
  const missingPhoto = shown.filter((item) => !item.assets.some((asset) => asset.kind === "image"));

  function move(index: number, delta: number) {
    const ids = category.items.map((item) => item.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    actions.reorder.mutate({ itemIds: ids }, { onError: (error) => toast.error(error.message) });
  }

  return (
    <Panel
      title={category.name}
      description={
        category.enabled
          ? `Guests asking for "${category.name.toLowerCase()}" get these as cards.`
          : "Hidden from guests."
      }
      action={
        <Button size="sm" onClick={() => setOpen("new")}>
          <Plus className="size-3.5" />
          Add item
        </Button>
      }
    >
      {missingPhoto.length > 0 && shown.length > 0 ? (
        <div className="flex gap-2.5 border-b border-slate-100 bg-amber-50/70 px-5 py-3 text-xs leading-relaxed text-amber-900">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          <p>
            Cards are shown only when every item has a photo. Missing: {missingPhoto.map((item) => item.title).join(", ")}.
            Until then guests get a list.
          </p>
        </div>
      ) : null}
      {category.items.length === 0 ? (
        <EmptyState
          icon={ImagePlus}
          title="No items yet"
          description="Add each restaurant, room type or experience with a short card text and a photo."
        />
      ) : (
        <ul className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
          {category.items.map((item, index) => {
            const photo = item.assets.find((asset) => asset.kind === "image" && asset.url);
            const pdfs = item.assets.filter((asset) => asset.kind === "pdf").length;
            return (
              <li
                key={item.id}
                className={cn(
                  "group overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-indigo-300 hover:shadow-sm",
                  !item.enabled && "opacity-60",
                )}
              >
                <button type="button" className="block w-full text-left" onClick={() => setOpen(item)}>
                  <div className="grid aspect-[16/9] place-items-center bg-slate-100">
                    {photo?.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo.url} alt="" className="size-full object-cover" />
                    ) : (
                      <ImageIcon className="size-6 text-slate-400" />
                    )}
                  </div>
                  <div className="space-y-1 p-3">
                    <p className="truncate text-sm font-medium text-slate-900">{item.title}</p>
                    <p className="line-clamp-2 text-xs text-slate-500">{item.shortDescription}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {!item.enabled ? <Pill tone="slate">Hidden</Pill> : null}
                      {!photo ? <Pill tone="amber">No photo</Pill> : null}
                      {pdfs ? <Pill tone="indigo">PDF</Pill> : null}
                    </div>
                  </div>
                </button>
                <div className="flex justify-end gap-1 border-t border-slate-100 px-2 py-1">
                  <Button size="icon-xs" variant="ghost" aria-label="Move earlier" onClick={() => move(index, -1)} disabled={index === 0}>
                    <ArrowLeft />
                  </Button>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    aria-label="Move later"
                    onClick={() => move(index, 1)}
                    disabled={index === category.items.length - 1}
                  >
                    <ArrowRight />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <ItemSheet
        key={open === null ? "closed" : open === "new" ? "new" : open.id}
        slug={slug}
        category={category}
        item={open}
        onClose={() => setOpen(null)}
      />
    </Panel>
  );
}

interface DraftAsset {
  fileId: string;
  kind: "image" | "pdf";
  caption: string;
  url: string | null;
  name: string | null;
}

function ItemSheet({
  slug,
  category,
  item,
  onClose,
}: {
  slug: string;
  category: ContentCategoryView;
  item: ContentItemView | "new" | null;
  onClose: () => void;
}) {
  const actions = useContentActions(slug);
  const existing = item && item !== "new" ? item : null;
  const [title, setTitle] = useState(existing?.title ?? "");
  const [short, setShort] = useState(existing?.shortDescription ?? "");
  const [details, setDetails] = useState(existing?.details ?? "");
  const [enabled, setEnabled] = useState(existing?.enabled ?? true);
  const [assets, setAssets] = useState<DraftAsset[]>(
    (existing?.assets ?? []).map((asset: ContentAssetView) => ({ ...asset, caption: asset.caption ?? "" })),
  );
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const saving = actions.createItem.isPending || actions.updateItem.isPending;
  const images = assets.filter((asset) => asset.kind === "image");
  const pdfs = assets.filter((asset) => asset.kind === "pdf");

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const uploaded = await uploadContentFile(slug, file);
        setAssets((current) => [
          ...current,
          { fileId: uploaded.id, kind: uploaded.kind, caption: "", url: uploaded.url, name: uploaded.name },
        ]);
      }
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setUploading(false);
      if (imageInput.current) imageInput.current.value = "";
      if (pdfInput.current) pdfInput.current.value = "";
    }
  }

  function moveImage(fileId: string, delta: number) {
    setAssets((current) => {
      const list = current.filter((asset) => asset.kind === "image");
      const rest = current.filter((asset) => asset.kind !== "image");
      const index = list.findIndex((asset) => asset.fileId === fileId);
      const target = index + delta;
      if (index < 0 || target < 0 || target >= list.length) return current;
      [list[index], list[target]] = [list[target], list[index]];
      return [...list, ...rest];
    });
  }

  function save() {
    if (title.trim().length < 2) return toast.error("Give the item a title.");
    if (!short.trim()) return toast.error("Add the card text.");
    if (images.length > CONTENT_LIMITS.images) return toast.error(`At most ${CONTENT_LIMITS.images} photos.`);
    if (pdfs.length > CONTENT_LIMITS.pdfs) return toast.error(`At most ${CONTENT_LIMITS.pdfs} PDFs.`);
    const input = {
      title: title.trim(),
      shortDescription: short.trim(),
      details: details.trim() || null,
      enabled,
      assets: assets.map((asset) => ({ fileId: asset.fileId, kind: asset.kind, caption: asset.caption.trim() || null })),
    };
    const done = {
      onSuccess: () => {
        toast.success(existing ? "Item saved" : "Item added");
        onClose();
      },
      onError: (error: Error) => toast.error(error.message),
    };
    if (existing) actions.updateItem.mutate({ id: existing.id, input }, done);
    else actions.createItem.mutate({ categoryId: category.id, input }, done);
  }

  function remove() {
    if (!existing) return;
    if (!confirmDelete) return setConfirmDelete(true);
    actions.deleteItem.mutate(existing.id, {
      onSuccess: () => {
        toast.success(`${existing.title} deleted`);
        onClose();
      },
      onError: (error) => toast.error(error.message),
    });
  }

  const cover = images[0]?.url ?? null;

  return (
    <Sheet open={item !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-xl">
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle className="text-lg">{existing ? "Edit item" : `Add to ${category.name}`}</SheetTitle>
          <SheetDescription>
            The card text and first photo make the guest&apos;s card. Details answer &quot;tell me about…&quot; and are
            also added to the knowledge base for follow-up questions.
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <Field label="Title">
            <input
              className="field"
              value={title}
              maxLength={CONTENT_LIMITS.itemTitle}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Neem Restaurant"
            />
          </Field>
          <Field
            label="Card text"
            hint={`${short.length}/${CONTENT_LIMITS.shortDescription} — one line under the title on the card.`}
          >
            <input
              className="field"
              value={short}
              maxLength={CONTENT_LIMITS.shortDescription}
              onChange={(event) => setShort(event.target.value)}
              placeholder="All-day dining with Indian and continental food"
            />
          </Field>

          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-700">Card preview</p>
            <div className="w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="grid aspect-[16/10] place-items-center bg-slate-100">
                {cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cover} alt="" className="size-full object-cover" />
                ) : (
                  <ImageIcon className="size-6 text-slate-400" />
                )}
              </div>
              <div className="space-y-0.5 p-3">
                <p className="truncate text-sm font-semibold text-slate-900">{title || "Title"}</p>
                <p className="line-clamp-2 text-xs text-slate-500">{short || "Card text"}</p>
              </div>
              <div className="border-t border-slate-100 py-2 text-center text-xs font-medium text-indigo-600">Explore</div>
            </div>
          </div>

          <Field label="Details" hint="Hours, what's included, dress code… sent when a guest taps Explore.">
            <textarea
              className="field"
              rows={6}
              value={details}
              maxLength={CONTENT_LIMITS.details}
              onChange={(event) => setDetails(event.target.value)}
            />
          </Field>

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-700">
                Photos <span className="font-normal text-slate-500">({images.length}/{CONTENT_LIMITS.images}, JPEG or PNG up to 5 MB)</span>
              </p>
              <Button size="sm" variant="outline" onClick={() => imageInput.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                Upload
              </Button>
              <input
                ref={imageInput}
                type="file"
                accept="image/jpeg,image/png"
                multiple
                hidden
                onChange={(event) => void upload(event.target.files)}
              />
            </div>
            {images.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
                No photos. Without one, this item can&apos;t appear as a card.
              </p>
            ) : (
              <ul className="space-y-2">
                {images.map((asset, index) => (
                  <li key={asset.fileId} className="flex items-center gap-3 rounded-lg border border-slate-200 p-2">
                    {asset.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={asset.url} alt="" className="size-12 shrink-0 rounded-md object-cover" />
                    ) : (
                      <div className="grid size-12 shrink-0 place-items-center rounded-md bg-slate-100">
                        <ImageIcon className="size-4 text-slate-400" />
                      </div>
                    )}
                    <input
                      className="field h-8 flex-1 text-xs"
                      placeholder={index === 0 ? "Caption (optional) — cover photo" : "Caption (optional)"}
                      value={asset.caption}
                      maxLength={120}
                      onChange={(event) =>
                        setAssets((current) =>
                          current.map((entry) =>
                            entry.fileId === asset.fileId ? { ...entry, caption: event.target.value } : entry,
                          ),
                        )
                      }
                    />
                    <Button size="icon-xs" variant="ghost" aria-label="Move up" onClick={() => moveImage(asset.fileId, -1)} disabled={index === 0}>
                      <ArrowUp />
                    </Button>
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label="Move down"
                      onClick={() => moveImage(asset.fileId, 1)}
                      disabled={index === images.length - 1}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label="Remove photo"
                      onClick={() => setAssets((current) => current.filter((entry) => entry.fileId !== asset.fileId))}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-700">
                Menu or brochure <span className="font-normal text-slate-500">(PDF up to 20 MB)</span>
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => pdfInput.current?.click()}
                disabled={uploading || pdfs.length >= CONTENT_LIMITS.pdfs}
              >
                <Upload className="size-3.5" />
                Upload PDF
              </Button>
              <input
                ref={pdfInput}
                type="file"
                accept="application/pdf"
                hidden
                onChange={(event) => void upload(event.target.files)}
              />
            </div>
            {pdfs.map((asset) => (
              <div key={asset.fileId} className="flex items-center gap-3 rounded-lg border border-slate-200 p-2">
                <FileText className="size-5 shrink-0 text-rose-500" />
                <a
                  href={asset.url ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="w-32 shrink-0 truncate text-xs text-indigo-600 hover:underline"
                >
                  {asset.name ?? "PDF"}
                </a>
                <input
                  className="field h-8 flex-1 text-xs"
                  placeholder="Label, e.g. Dinner menu"
                  value={asset.caption}
                  maxLength={120}
                  onChange={(event) =>
                    setAssets((current) =>
                      current.map((entry) =>
                        entry.fileId === asset.fileId ? { ...entry, caption: event.target.value } : entry,
                      ),
                    )
                  }
                />
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label="Remove PDF"
                  onClick={() => setAssets((current) => current.filter((entry) => entry.fileId !== asset.fileId))}
                >
                  <X />
                </Button>
              </div>
            ))}
          </section>

          <div className="rounded-xl border border-slate-200">
            <ToggleRow
              title="Shown to guests"
              description="Hidden items are kept but never sent, and are removed from the knowledge base."
              checked={enabled}
              onChange={setEnabled}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5">
          {existing ? (
            <Button
              variant={confirmDelete ? "destructive" : "ghost"}
              onClick={remove}
              disabled={actions.deleteItem.isPending}
            >
              <Trash2 className="size-4" />
              {confirmDelete ? "Confirm delete" : "Delete"}
            </Button>
          ) : null}
          <Button variant="ghost" className="ml-auto" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || uploading}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {existing ? "Save item" : "Add item"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ── Test as guest ────────────────────────────────────────────────────────

const REASONS: Record<string, string> = {
  no_match: "No catalogue match — the AI agents would answer from the knowledge base.",
  booking: "Looks like a booking request — the booking agent handles it.",
  booking_in_progress: "Part of a booking — the booking agent handles it.",
  escalation: "Needs a person — handed to staff.",
  smalltalk: "A greeting — the assistant replies normally.",
  guard: "Blocked by the input guard.",
};

function TestAsGuest({ slug }: { slug: string }) {
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<PreviewResult | null>(null);
  const [pending, setPending] = useState(false);

  async function run() {
    if (!message.trim()) return;
    setPending(true);
    try {
      setResult(await previewContent(slug, message.trim()));
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Panel title="Test as guest" description="See what a message gets from the catalogue. Nothing is sent or stored.">
      <form
        className="flex gap-2 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <input
          className="field flex-1"
          value={message}
          maxLength={300}
          onChange={(event) => setMessage(event.target.value)}
          placeholder='e.g. "show me your restaurants" or "tell me about Neem"'
        />
        <Button type="submit" disabled={pending || !message.trim()}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
          Test
        </Button>
      </form>
      {result ? (
        <div className="border-t border-slate-100 p-5">
          {!result.matched ? (
            <p className="text-sm text-slate-600">{REASONS[result.reason] ?? result.reason}</p>
          ) : (
            <div className="space-y-3">
              <Pill tone="indigo">{result.kind === "category" ? `Category: ${result.content.categoryName}` : "Item"}</Pill>
              {result.content.cards.length ? (
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {result.content.cards.map((card) => (
                    <div key={card.id} className="w-44 shrink-0 overflow-hidden rounded-xl border border-slate-200">
                      <div className="grid aspect-[16/10] place-items-center bg-slate-100">
                        {card.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={card.imageUrl} alt="" className="size-full object-cover" />
                        ) : (
                          <ImageIcon className="size-5 text-slate-400" />
                        )}
                      </div>
                      <div className="p-2.5">
                        <p className="truncate text-xs font-semibold text-slate-900">{card.title}</p>
                        <p className="line-clamp-2 text-[11px] text-slate-500">{card.subtitle}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              {result.content.images[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={result.content.images[0].url} alt="" className="h-36 rounded-xl object-cover" />
              ) : null}
              <p className="whitespace-pre-line rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{result.reply}</p>
              {result.content.document ? (
                <a
                  href={result.content.document.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:underline"
                >
                  <FileText className="size-4" />
                  {result.content.document.label}
                </a>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </Panel>
  );
}
