"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Clapperboard, ImagePlus, ImageUp, Loader2, Music2, PackagePlus, Search, Send, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { mediaSrc } from "@/lib/config";
import {
  CAPTION_MAX,
  cropToJpeg,
  HASHTAG_MAX,
  hashtagsOf,
  loadPhoto,
  musicPreviewSrc,
  REEL_SECONDS,
  uploadPostPhoto,
  usePostActions,
  type CaptionLang,
  type MusicTrack,
  type ReelSeconds,
  type Shape,
} from "@/lib/posts";
import { uploadProductPhoto, useProductActions, useProducts, useProductSetup, type Product, type ProductPhoto } from "@/lib/products";
import { ProductSheet } from "@/components/products/product-sheet";
import { money } from "@/lib/reservations";
import { cn } from "@/lib/utils";
import { MusicChoice, MusicPicker, ReelPreview, usePreviewPlayer } from "./music-picker";
import { cropArea, MIN_WIDTH, PhotoCropper, ratioOf, START_VIEW, type CropView } from "./photo-cropper";

const LANGS: Array<{ key: CaptionLang; label: string }> = [
  { key: "en", label: "English" },
  { key: "hinglish", label: "Hinglish" },
  { key: "tanglish", label: "Tanglish" },
];

const ACCEPT = "image/jpeg,image/png,image/webp";

/** A photo from the owner's computer (nothing uploaded yet), or one of a product's. */
type PhotoSource = { kind: "file"; file: File } | { kind: "product"; url: string };

const sourceKey = (source: PhotoSource) =>
  source.kind === "file" ? `file:${source.file.name}:${source.file.size}:${source.file.lastModified}` : `url:${source.url}`;

/** A datetime-local value an hour from now, on the next quarter hour. */
function inAnHour(): string {
  const at = new Date(Date.now() + 60 * 60_000);
  at.setMinutes(Math.ceil(at.getMinutes() / 15) * 15, 0, 0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

/**
 * New post: a photo from the computer or a product, cropped to fit, a caption,
 * now or later. A product is optional: without one it is a plain photo post.
 */
export function ComposerSheet({ slug, onClose }: { slug: string; onClose: () => void }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [source, setSource] = useState<PhotoSource | null>(null);

  return (
    <Sheet open onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        <SheetHeader className="border-b px-5 py-4 pr-14">
          <SheetTitle className="text-lg">New Instagram post</SheetTitle>
          <SheetDescription>
            {source
              ? "Crop the photo, check the caption, then post now or pick a time."
              : product
                ? `Pick a photo of ${product.code}, or upload a new one.`
                : "Upload a photo from your computer, or pick one of your products."}
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {source ? (
            <Compose
              slug={slug}
              source={source}
              product={product}
              onProduct={setProduct}
              onBack={() => setSource(null)}
              onDone={onClose}
            />
          ) : product ? (
            <PhotoPicker
              product={product}
              onBack={() => setProduct(null)}
              onPick={(url) => setSource({ kind: "product", url })}
              onFile={(file) => setSource({ kind: "file", file })}
            />
          ) : (
            <div className="space-y-6">
              <UploadZone onFile={(file) => setSource({ kind: "file", file })} />
              <div className="space-y-2">
                <p className="text-sm font-medium text-slate-900">Or post one of your products</p>
                <ProductPicker slug={slug} onPick={setProduct} />
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function UploadZone({ onFile }: { onFile: (file: File) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function take(files: FileList | null | undefined) {
    const picked = Array.from(files ?? []).find((candidate) => /^image\/(jpeg|png|webp)$/.test(candidate.type));
    if (picked) onFile(picked);
    else if (files?.length) setError("Choose a photo (JPEG, PNG or WebP).");
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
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
          "flex w-full items-center gap-4 rounded-xl border-2 border-dashed border-slate-200 p-5 text-left hover:border-indigo-300 hover:bg-indigo-50/40",
          dragging && "border-indigo-400 bg-indigo-50",
        )}
      >
        <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-indigo-50">
          <ImageUp className="size-6 text-indigo-500" aria-hidden />
        </span>
        <span>
          <span className="block text-sm font-medium text-slate-900">Upload a photo from your computer</span>
          <span className="block text-xs text-slate-500">
            Click or drop a JPEG, PNG or WebP. Link it to a product next, or post it as it is.
          </span>
        </span>
      </button>
      <input
        ref={picker}
        type="file"
        accept={ACCEPT}
        hidden
        aria-label="Photo from your computer"
        onChange={(event) => {
          take(event.target.files);
          event.target.value = "";
        }}
      />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

export function ProductPicker({ slug, onPick, autoFocus = false }: { slug: string; onPick: (product: Product) => void; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const { data, isPending } = useProducts(slug, { q, type: "", stock: "", page: 1 });
  const products = data?.products ?? [];
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <Input
          autoFocus={autoFocus}
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search by code or name"
          className="pl-9"
        />
      </div>
      {isPending && !data ? (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="size-4 animate-spin" /> Loading products…
        </p>
      ) : products.length ? (
        <ul className="max-h-[50vh] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
          {products.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onPick(item)}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-slate-50"
              >
                <ProductThumb product={item} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-900">{item.name}</span>
                  <span className="block text-xs text-slate-500">
                    {item.code} · {money(item.offerPrice ?? item.price)} · {item.photos.length} photo
                    {item.photos.length === 1 ? "" : "s"}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">{q ? "No product matches." : "No products yet."}</p>
      )}
    </div>
  );
}

function ProductThumb({ product }: { product: Product }) {
  return product.photos[0] ? (
    // eslint-disable-next-line @next/next/no-img-element -- served by the API
    <img src={mediaSrc(product.photos[0].url)} alt="" className="size-11 shrink-0 rounded-md object-cover" />
  ) : (
    <span className="size-11 shrink-0 rounded-md bg-slate-100" />
  );
}

function PhotoPicker({
  product,
  onBack,
  onPick,
  onFile,
}: {
  product: Product;
  onBack: () => void;
  onPick: (url: string) => void;
  onFile: (file: File) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-4">
      <BackButton onClick={onBack}>
        {product.code} · {product.name}
      </BackButton>
      <div className="grid grid-cols-3 gap-2">
        {product.photos.map((photo) => (
          <button
            key={photo.fileId}
            type="button"
            onClick={() => onPick(photo.url)}
            className="aspect-square overflow-hidden rounded-lg border border-slate-200 hover:ring-2 hover:ring-indigo-400"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- served by the API */}
            <img src={mediaSrc(photo.url)} alt="" className="size-full object-cover" />
          </button>
        ))}
        <button
          type="button"
          onClick={() => picker.current?.click()}
          className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-200 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/40"
        >
          <ImagePlus className="size-5 text-slate-400" />
          Upload new
        </button>
      </div>
      <input
        ref={picker}
        type="file"
        accept={ACCEPT}
        hidden
        aria-label="New photo of the product"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </div>
  );
}

function Compose({
  slug,
  source,
  product,
  onProduct,
  onBack,
  onDone,
}: {
  slug: string;
  source: PhotoSource;
  product: Product | null;
  onProduct: (product: Product | null) => void;
  onBack: () => void;
  onDone: () => void;
}) {
  const actions = usePostActions(slug);
  const productActions = useProductActions(slug);
  const photo = useQuery({
    queryKey: ["post-photo", sourceKey(source)],
    queryFn: () =>
      source.kind === "file"
        ? createImageBitmap(source.file).catch(() => {
            throw new Error(`${source.file.name} can't be opened. Use a JPEG, PNG or WebP photo.`);
          })
        : loadPhoto(source.url),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  const [shape, setShape] = useState<Shape>("portrait");
  const [view, setView] = useState<CropView>(START_VIEW);
  const [caption, setCaption] = useState("");
  const [lang, setLang] = useState<CaptionLang | null>(null);
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState(inAnHour);
  const [saving, setSaving] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [picking, setPicking] = useState(false);
  const [addToProduct, setAddToProduct] = useState(true);
  /** "Make a product": the uploaded photo, saved as a product photo, in the product form. */
  const [making, setMaking] = useState<ProductPhoto | null>(null);
  const [preparing, setPreparing] = useState(false);
  const productSetup = useProductSetup(slug).data;

  async function makeProduct() {
    if (source.kind !== "file") return;
    setPreparing(true);
    try {
      // The whole photo, not the post's crop.
      setMaking(await uploadProductPhoto(slug, source.file));
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : "The photo could not be added.");
    } finally {
      setPreparing(false);
    }
  }
  /** With a song, the post goes out as a Reel. */
  const [music, setMusic] = useState<MusicTrack | null>(null);
  const [seconds, setSeconds] = useState<ReelSeconds>(15);
  const [pickingMusic, setPickingMusic] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const player = usePreviewPlayer(slug);
  /** The cropped photo already uploaded, and the crop it was made from. */
  const uploaded = useRef<{ key: string; fileId: string } | null>(null);
  // The preview's photo is a blob URL; free it when it changes or the sheet closes.
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);

  const tags = hashtagsOf(caption).length;
  const captionError =
    caption.length > CAPTION_MAX
      ? `At most ${CAPTION_MAX.toLocaleString("en-IN")} characters.`
      : tags > HASHTAG_MAX
        ? `At most ${HASHTAG_MAX} hashtags.`
        : null;
  const image = photo.data;
  const tooSmall = image ? Math.min(image.width, image.height * ratioOf(shape)) < MIN_WIDTH : false;

  /** Crops and uploads once per crop; drafting and posting share the file. */
  async function croppedFileId(bitmap: ImageBitmap): Promise<string> {
    const forReel = Boolean(music);
    const key = JSON.stringify([sourceKey(source), shape, view, forReel]);
    if (uploaded.current?.key === key) return uploaded.current.fileId;
    const jpeg = await cropToJpeg(bitmap, cropArea(bitmap, ratioOf(shape), view));
    const { fileId } = await uploadPostPhoto(slug, jpeg, forReel);
    uploaded.current = { key, fileId };
    return fileId;
  }

  async function draft() {
    if (!product && !image) return;
    setDrafting(true);
    try {
      const from = product ? { productId: product.id } : { imageFileId: await croppedFileId(image as ImageBitmap) };
      const result = await actions.caption.mutateAsync({ ...from, lang });
      setCaption(result.caption);
      setLang(result.lang);
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : "The AI draft didn't come.");
    } finally {
      setDrafting(false);
    }
  }

  async function submit() {
    if (!image) return;
    player.stop();
    const scheduledFor = when === "later" ? new Date(at).toISOString() : null;
    setSaving(true);
    try {
      const imageFileId = await croppedFileId(image);
      await actions.create.mutateAsync({
        productId: product?.id ?? null,
        imageFileId,
        caption,
        scheduledFor,
        reel: music ? { audioId: music.audioId, seconds } : null,
      });
      toast.success(
        music
          ? when === "now"
            ? "Making the Reel and posting it to Instagram…"
            : "Reel scheduled."
          : when === "now"
            ? "Posting to Instagram…"
            : "Post scheduled.",
      );
      // The uncropped photo joins the product's own photos, so it shows there and in replies.
      if (source.kind === "file" && product && addToProduct) {
        try {
          const original = await uploadProductPhoto(slug, source.file);
          await productActions.addPhotos(product.id, [original.fileId]);
          void productActions.refresh();
        } catch (failure) {
          toast.error(
            `The post is saved, but the photo wasn't added to ${product.code}: ${failure instanceof Error ? failure.message : "try again from Products"}`,
          );
        }
      }
      onDone();
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : "The post couldn't be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <BackButton onClick={onBack}>Another photo</BackButton>

      <section className="space-y-2">
        <h3 className="text-sm font-medium text-slate-900">Photo</h3>
        {photo.isPending ? (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="size-4 animate-spin" /> Loading the photo…
          </p>
        ) : photo.error || !image ? (
          <p className="text-sm text-destructive">
            {photo.error instanceof Error ? photo.error.message : "This photo couldn't be loaded."} Pick another one.
          </p>
        ) : (
          <>
            <PhotoCropper
              image={image}
              forReel={Boolean(music)}
              shape={shape}
              view={view}
              onShape={(next) => {
                setShape(next);
                setView(START_VIEW);
              }}
              onView={setView}
            />
            {tooSmall ? (
              <p className="text-sm text-destructive">This photo is too small for Instagram. Pick a bigger one.</p>
            ) : null}
          </>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium text-slate-900">Music</h3>
        {pickingMusic ? (
          <MusicPicker
            slug={slug}
            onClose={() => setPickingMusic(false)}
            onPick={(track) => {
              // Play the chosen song straight away (a click, so the browser allows it).
              if (track.previewUrl) {
                if (player.playing) player.stop();
                player.toggle(track);
              } else player.stop();
              setMusic(track);
              setPickingMusic(false);
              setPreview(null);
              // The longest length the song allows, up to 15s.
              const fits = REEL_SECONDS.filter((value) => !track.durationMs || track.durationMs >= value * 1000);
              setSeconds(fits.includes(15) ? 15 : (fits.at(-1) ?? 7));
              // A Reel is 9:16; start there.
              if (!music) {
                setShape("tall");
                setView(START_VIEW);
              }
            }}
          />
        ) : music ? (
          <>
            <MusicChoice
              music={music}
              playing={player.playing === music.audioId}
              onToggle={() => player.toggle(music)}
              seconds={seconds}
              options={REEL_SECONDS}
              onSeconds={setSeconds}
              onChange={() => {
                player.stop();
                setPickingMusic(true);
              }}
              onRemove={() => {
                player.stop();
                setMusic(null);
                setPreview(null);
                if (shape === "tall") {
                  setShape("portrait");
                  setView(START_VIEW);
                }
              }}
            />
            {preview ? (
              <ReelPreview
                photoUrl={preview}
                seconds={seconds}
                previewUrl={music.previewUrl ? musicPreviewSrc(slug, music.audioId) : null}
                onClose={() => setPreview(null)}
              />
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={!image || tooSmall}
                onClick={() =>
                  image &&
                  (player.stop(),
                  void cropToJpeg(image, cropArea(image, ratioOf(shape), view))
                    .then((blob) => setPreview(URL.createObjectURL(blob)))
                    .catch(() => toast.error("The preview couldn't be made.")))
                }
              >
                <Clapperboard className="size-4" /> Preview the Reel
              </Button>
            )}
          </>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-200 px-3 py-2.5">
            <span className="text-sm text-slate-600">None: a photo post</span>
            <Button size="sm" variant="outline" onClick={() => setPickingMusic(true)}>
              <Music2 className="size-4" /> Add music
            </Button>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium text-slate-900">Product</h3>
        {picking ? (
          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <ProductPicker
              slug={slug}
              autoFocus
              onPick={(item) => {
                onProduct(item);
                setPicking(false);
              }}
            />
            <Button size="sm" variant="ghost" onClick={() => setPicking(false)}>
              Back
            </Button>
          </div>
        ) : product ? (
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
            <ProductThumb product={product} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-slate-900">{product.name}</span>
              <span className="block text-xs text-slate-500">
                {product.code} · comments on the post get its replies
              </span>
            </span>
            <Button size="sm" variant="outline" onClick={() => setPicking(true)}>
              Change
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onProduct(null)} aria-label="Remove the product">
              <X className="size-4" />
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-200 px-3 py-2.5">
            <span className="text-sm text-slate-600">None: a plain photo post</span>
            <span className="flex items-center gap-2">
              {source.kind === "file" ? (
                <Button size="sm" variant="outline" disabled={preparing || !productSetup} onClick={() => void makeProduct()}>
                  {preparing ? <Loader2 className="size-4 animate-spin" /> : <PackagePlus className="size-4" />}
                  Make a product
                </Button>
              ) : null}
              <Button size="sm" variant="outline" onClick={() => setPicking(true)}>
                Pick product
              </Button>
            </span>
          </div>
        )}
        {!product && !picking ? (
          <p className="text-xs text-slate-500">
            {source.kind === "file" ? "Make a product from this photo, or pick one you have," : "Pick the product"} so
            the post shows on it and comments get its replies. You can also link one later from the Posts page.
          </p>
        ) : null}
        {making && productSetup ? (
          <ProductSheet
            slug={slug}
            setup={productSetup}
            product={null}
            startPhotos={[making]}
            fillOnOpen
            onClose={() => setMaking(null)}
            onSaved={(saved) => {
              onProduct(saved);
              // The photo is on the product already.
              setAddToProduct(false);
              toast.success(`${saved.code} made and picked for this post.`);
            }}
          />
        ) : null}
        {source.kind === "file" && product && !picking ? (
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={addToProduct}
              onChange={(event) => setAddToProduct(event.target.checked)}
              className="accent-indigo-600"
            />
            Also add this photo to {product.code}&apos;s photos
          </label>
        ) : null}
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-slate-900">Caption</h3>
          <div className="flex items-center gap-2">
            <select
              value={lang ?? ""}
              onChange={(event) => setLang((event.target.value || null) as CaptionLang | null)}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
              aria-label="Caption language"
            >
              <option value="">Shop&apos;s usual language</option>
              {LANGS.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={drafting || (!product && (!image || tooSmall))}
              onClick={() => void draft()}
            >
              {drafting ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {caption ? "Draft again" : "Draft with AI"}
            </Button>
          </div>
        </div>
        <Textarea
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
          rows={8}
          placeholder={
            product
              ? `Write a caption, or draft one with AI. Ending with "DM ${product.code} to order" lets the assistant answer DMs about it.`
              : "Write a caption, or let AI draft one from the photo."
          }
        />
        <p className={cn("text-xs", captionError ? "text-destructive" : "text-slate-500")}>
          {captionError ??
            `${caption.length.toLocaleString("en-IN")} / ${CAPTION_MAX.toLocaleString("en-IN")} characters · ${tags} / ${HASHTAG_MAX} hashtags`}
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium text-slate-900">When</h3>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" checked={when === "now"} onChange={() => setWhen("now")} className="accent-indigo-600" />
            Post now
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={when === "later"} onChange={() => setWhen("later")} className="accent-indigo-600" />
            Schedule
          </label>
          {when === "later" ? (
            <Input
              type="datetime-local"
              value={at}
              onChange={(event) => setAt(event.target.value)}
              className="w-auto"
              aria-label="Post at"
            />
          ) : null}
        </div>
        {when === "later" ? (
          <p className="text-xs text-slate-500">At least 5 minutes from now, within 75 days. Your device&apos;s time.</p>
        ) : null}
      </section>

      <div className="flex justify-end border-t border-slate-100 pt-4">
        <Button
          disabled={
            saving || picking || pickingMusic || !image || tooSmall || !caption.trim() || Boolean(captionError) || (when === "later" && !at)
          }
          onClick={() => void submit()}
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          {music ? (when === "now" ? "Post Reel now" : "Schedule Reel") : when === "now" ? "Post now" : "Schedule post"}
        </Button>
      </div>
    </div>
  );
}

function BackButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
    >
      <ArrowLeft className="size-4" /> {children}
    </button>
  );
}
