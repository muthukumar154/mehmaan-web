"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Building,
  CalendarClock,
  Clapperboard,
  ExternalLink,
  ImageUp,
  Loader2,
  Megaphone,
  Music2,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings2,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { MusicChoice, MusicPicker, ReelPreview, usePreviewPlayer } from "@/components/posts/music-picker";
import { cropArea, MIN_WIDTH, PhotoCropper, ratioOf, START_VIEW, type CropView } from "@/components/posts/photo-cropper";
import { EditPost, SettingsPanel } from "@/components/posts/posts";
import { useHotel } from "@/components/shell/hotel-context";
import { canManage, EmptyState, PageBody, PageHeader, Panel, Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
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
  usePosts,
  type CaptionLang,
  type MusicTrack,
  type PostTab,
  type ReelSeconds,
  type Shape,
  type ShopPost,
} from "@/lib/posts";
import { priceLine, STATUS_LABEL, useListings, type Listing } from "@/lib/realty";
import { cn } from "@/lib/utils";

const TABS: Array<{ key: PostTab; label: string }> = [
  { key: "scheduled", label: "Scheduled" },
  { key: "published", label: "Published" },
  { key: "failed", label: "Failed" },
];

const LANGS: Array<{ key: CaptionLang; label: string }> = [
  { key: "en", label: "English" },
  { key: "hinglish", label: "Hinglish" },
  { key: "tanglish", label: "Tanglish" },
];

const isTab = (value: string | null): value is PostTab =>
  value === "scheduled" || value === "published" || value === "failed";

const time = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(
    new Date(iso),
  );

/** A datetime-local value an hour from now, on the next quarter hour. */
function inAnHour(): string {
  const at = new Date(Date.now() + 60 * 60_000);
  at.setMinutes(Math.ceil(at.getMinutes() / 15) * 15, 0, 0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

/** Posts for real estate: a listing's photo (or Reel) on the business's Instagram, now or later. */
export function RealtyPosts() {
  const { hotel } = useHotel();
  const params = useSearchParams();
  const router = useRouter();
  const asked = params.get("tab");
  const startListing = params.get("listing");
  const [tab, setTab] = useState<PostTab>(isTab(asked) ? asked : "scheduled");
  const [composing, setComposing] = useState(Boolean(startListing));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const owner = canManage(hotel.role);
  const { data, isPending, dataUpdatedAt } = usePosts(hotel.slug, tab, owner);

  if (!owner) {
    return (
      <PageBody>
        <EmptyState icon={Megaphone} title="Only the owner can post" description="Ask the owner to post listings from this page." />
      </PageBody>
    );
  }

  const connected = data?.instagram.connected ?? true;
  const counts = data?.counts;

  return (
    <PageBody>
      <PageHeader
        title="Posts"
        description="Post a listing's photo to your Instagram, or the photo with music as a Reel, now or at a set time. The caption ends with the listing code, so DMs about it get its details."
        actions={
          <>
            <Button variant="outline" onClick={() => setSettingsOpen((open) => !open)}>
              <Settings2 className="size-4" /> Post settings
            </Button>
            <Button disabled={!connected} onClick={() => setComposing(true)}>
              <Plus className="size-4" /> New post
            </Button>
          </>
        }
      />

      {!connected ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          Connect Instagram first.{" "}
          <Link href="/channels" className="font-medium underline">
            Open Channels
          </Link>
          . The token needs the <code>instagram_content_publish</code> permission.
        </div>
      ) : null}

      {settingsOpen && data ? (
        <SettingsPanel
          key={JSON.stringify(data.settings)}
          slug={hotel.slug}
          settings={data.settings}
          onDone={() => setSettingsOpen(false)}
        />
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        {TABS.map((item) => {
          const count = counts ? counts[item.key] : null;
          const unseen = item.key === "failed" ? (counts?.failedUnseen ?? 0) : 0;
          return (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={cn(
                "rounded-2xl border p-4 text-left transition",
                tab === item.key
                  ? "border-transparent bg-brand text-white shadow-lift"
                  : "border-slate-200/70 bg-white shadow-soft hover:-translate-y-0.5",
              )}
            >
              <p className={cn("text-xs font-medium", tab === item.key ? "text-indigo-100" : "text-slate-500")}>
                {item.label}
                {unseen ? <span className="ml-2 rounded-full bg-rose-500 px-1.5 text-[10px] text-white">{unseen} new</span> : null}
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{count ?? "–"}</p>
            </button>
          );
        })}
      </div>

      <Panel>
        {isPending && !data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-20 w-full" />
            ))}
          </div>
        ) : data?.posts.length ? (
          <ul className="divide-y divide-slate-100">
            {data.posts.map((item) => (
              <PostRow key={item.id} slug={hotel.slug} post={item} checkedAt={dataUpdatedAt} />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={Megaphone}
            title={tab === "scheduled" ? "Nothing scheduled" : tab === "published" ? "No posts yet" : "No failed posts"}
            description={
              tab === "failed" ? "Posts that couldn't be made show here, with the reason." : "Press New post to post a listing."
            }
          />
        )}
      </Panel>

      {composing ? (
        <ListingPostSheet
          slug={hotel.slug}
          startListingId={startListing}
          onClose={() => {
            setComposing(false);
            if (startListing) router.replace("/posts");
          }}
        />
      ) : null}
    </PageBody>
  );
}

function PostRow({ slug, post, checkedAt }: { slug: string; post: ShopPost; checkedAt: number }) {
  const actions = usePostActions(slug);
  const [editing, setEditing] = useState(false);
  const retrying = post.status === "scheduled" && post.attempts > 0;
  const going = post.status === "publishing" || (post.status === "scheduled" && Date.parse(post.scheduledFor) <= checkedAt);

  async function run(action: Promise<unknown>, done: string) {
    try {
      await action;
      toast.success(done);
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : "That didn't work.");
    }
  }

  return (
    <li className="flex gap-4 px-5 py-4">
      {post.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- served by the API
        <img src={mediaSrc(post.imageUrl)} alt="" className="size-20 shrink-0 rounded-lg object-cover" />
      ) : (
        <span className="size-20 shrink-0 rounded-lg bg-slate-100" />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-medium text-slate-900">
            {post.listing ? `${post.listing.code} · ${post.listing.title}` : post.kind === "reel" ? "Reel" : "Photo post"}
          </p>
          {post.kind === "reel" ? <Pill tone="indigo">Reel</Pill> : null}
          {post.status === "published" ? (
            <Pill tone="emerald">Published</Pill>
          ) : post.status === "failed" ? (
            <Pill tone="rose">Failed</Pill>
          ) : retrying ? (
            <Pill tone="amber">Retrying</Pill>
          ) : going ? (
            <Pill tone="indigo">Posting…</Pill>
          ) : (
            <Pill tone="slate">Scheduled</Pill>
          )}
        </div>
        <p className="text-xs text-slate-500">
          {post.status === "published" && post.publishedAt
            ? `Posted ${time(post.publishedAt)}`
            : post.status === "failed"
              ? `Was due ${time(post.scheduledFor)}`
              : `Goes out ${time(post.scheduledFor)}`}
        </p>
        {post.music ? (
          <p className="flex items-center gap-1.5 truncate text-xs text-indigo-700">
            <Music2 className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">
              {[post.music.title, post.music.artist, post.reelSeconds ? `${post.reelSeconds}s` : null].filter(Boolean).join(" · ")}
            </span>
          </p>
        ) : null}
        {editing ? (
          <EditPost slug={slug} post={post} onDone={() => setEditing(false)} />
        ) : (
          <p className="line-clamp-2 whitespace-pre-line text-sm text-slate-600">{post.caption}</p>
        )}
        {post.lastError && post.status !== "published" ? (
          <p className={cn("text-xs", post.status === "failed" ? "text-destructive" : "text-amber-700")}>{post.lastError}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        {post.status === "published" && post.permalink ? (
          <a
            href={post.permalink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
          >
            View on Instagram <ExternalLink className="size-3" />
          </a>
        ) : null}
        {post.status === "scheduled" && !going && !editing ? (
          <>
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
              <CalendarClock className="size-4" /> Edit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={actions.cancel.isPending}
              onClick={() => void run(actions.cancel.mutateAsync(post.id), "Post cancelled.")}
            >
              <X className="size-4" /> Cancel
            </Button>
          </>
        ) : null}
        {post.status === "failed" ? (
          <Button size="sm" disabled={actions.retry.isPending} onClick={() => void run(actions.retry.mutateAsync(post.id), "Trying again…")}>
            {actions.retry.isPending ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
            Try again
          </Button>
        ) : null}
      </div>
    </li>
  );
}

/* ── New post ──────────────────────────────────────────────────────── */

type PhotoSource = { kind: "file"; file: File } | { kind: "url"; url: string };

const sourceKey = (source: PhotoSource) =>
  source.kind === "file" ? `file:${source.file.name}:${source.file.size}:${source.file.lastModified}` : `url:${source.url}`;

/** Pick a listing (or none), then one of its photos or a new one, then crop, music, caption and time. */
function ListingPostSheet({ slug, startListingId, onClose }: { slug: string; startListingId: string | null; onClose: () => void }) {
  const listings = useListings(slug);
  // Opened from a listing ("Post to Instagram"): it starts picked.
  const [listingId, setListingId] = useState<string | null>(startListingId);
  const listing = listings.data?.find((item) => item.id === listingId) ?? null;
  const setListing = (next: Listing | null) => setListingId(next?.id ?? null);
  const [plain, setPlain] = useState(false);
  const [source, setSource] = useState<PhotoSource | null>(null);

  const picked = listing || plain;
  return (
    <Sheet open onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>New post</SheetTitle>
          <SheetDescription>
            {!picked
              ? "Pick the listing to post. Its code goes in the caption, so DMs about it get its details."
              : !source
                ? listing
                  ? `Pick a photo of ${listing.code}, or upload a new one.`
                  : "Upload a photo: an open house, a festival greeting, a project update."
                : "Crop the photo, write the caption, and post it now or later."}
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          {!picked ? (
            <ListingPicker
              listings={listings.data ?? []}
              loading={listings.isPending}
              onPick={setListing}
              onPlain={() => setPlain(true)}
            />
          ) : !source ? (
            <PhotoChoice
              listing={listing}
              onBack={() => {
                setListing(null);
                setPlain(false);
              }}
              onPick={setSource}
            />
          ) : (
            <Compose
              key={sourceKey(source)}
              slug={slug}
              listing={listing}
              source={source}
              onBack={() => setSource(null)}
              onDone={onClose}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ListingThumb({ listing }: { listing: Listing }) {
  return listing.photos[0] ? (
    // eslint-disable-next-line @next/next/no-img-element -- served by the API
    <img src={mediaSrc(listing.photos[0].url)} alt="" className="size-11 shrink-0 rounded-md object-cover" />
  ) : (
    <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-400">
      <Building className="size-5" />
    </span>
  );
}

function ListingPicker({
  listings,
  loading,
  onPick,
  onPlain,
}: {
  listings: Listing[];
  loading: boolean;
  onPick: (listing: Listing) => void;
  onPlain: () => void;
}) {
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  // Drafts and sold ones too: an owner may post "Sold!" or a teaser.
  const shown = listings.filter((item) =>
    !words ? true : [item.code, item.title, item.address.locality, item.address.city].join(" ").toLowerCase().includes(words),
  );
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <Input autoFocus value={q} onChange={(event) => setQ(event.target.value)} placeholder="Code, title or area" className="pl-9" />
      </div>
      {loading ? (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="size-4 animate-spin" /> Loading listings…
        </p>
      ) : shown.length ? (
        <ul className="max-h-[55vh] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
          {shown.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => onPick(item)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-slate-50">
                <ListingThumb listing={item} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-900">
                    {item.code} · {item.title}
                  </span>
                  <span className="block truncate text-xs text-slate-500">
                    {[priceLine(item), item.address.locality, `${item.photos.length} photo${item.photos.length === 1 ? "" : "s"}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {item.status !== "available" ? <Pill tone="slate">{STATUS_LABEL[item.status]}</Pill> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">{words ? "No listing matches." : "No listings yet."}</p>
      )}
      <button type="button" onClick={onPlain} className="text-sm font-medium text-indigo-600 hover:underline">
        Or post a photo without a listing
      </button>
    </div>
  );
}

function PhotoChoice({ listing, onBack, onPick }: { listing: Listing | null; onBack: () => void; onPick: (source: PhotoSource) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-4">
      <BackButton onClick={onBack}>{listing ? "Another listing" : "Pick a listing"}</BackButton>
      {listing?.photos.length ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {listing.photos.map((photo) => (
            <button
              key={photo.fileId}
              type="button"
              onClick={() => onPick({ kind: "url", url: photo.url })}
              className="overflow-hidden rounded-lg border border-slate-200 hover:ring-2 hover:ring-indigo-400"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- served by the API */}
              <img src={mediaSrc(photo.url)} alt="" className="aspect-square w-full object-cover" />
            </button>
          ))}
        </div>
      ) : listing ? (
        <p className="text-sm text-slate-500">{listing.code} has no photos yet. Upload one.</p>
      ) : null}
      <Button variant="outline" onClick={() => input.current?.click()}>
        <ImageUp className="size-4" /> Upload a photo
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onPick({ kind: "file", file });
        }}
      />
    </div>
  );
}

function Compose({
  slug,
  listing,
  source,
  onBack,
  onDone,
}: {
  slug: string;
  listing: Listing | null;
  source: PhotoSource;
  onBack: () => void;
  onDone: () => void;
}) {
  const actions = usePostActions(slug);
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
  const [music, setMusic] = useState<MusicTrack | null>(null);
  const [seconds, setSeconds] = useState<ReelSeconds>(15);
  const [pickingMusic, setPickingMusic] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const player = usePreviewPlayer(slug);
  const uploaded = useRef<{ key: string; fileId: string } | null>(null);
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
    if (!listing && !image) return;
    setDrafting(true);
    try {
      const from = listing ? { listingId: listing.id } : { imageFileId: await croppedFileId(image as ImageBitmap) };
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
    setSaving(true);
    try {
      await actions.create.mutateAsync({
        productId: null,
        listingId: listing?.id ?? null,
        imageFileId: await croppedFileId(image),
        caption,
        scheduledFor: when === "later" ? new Date(at).toISOString() : null,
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

      {listing ? (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
          <ListingThumb listing={listing} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-slate-900">
              {listing.code} · {listing.title}
            </span>
            <span className="block truncate text-xs text-slate-500">{priceLine(listing)}</span>
          </span>
        </div>
      ) : null}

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
            {tooSmall ? <p className="text-sm text-destructive">This photo is too small for Instagram. Pick a bigger one.</p> : null}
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
              if (track.previewUrl) {
                if (player.playing) player.stop();
                player.toggle(track);
              } else player.stop();
              setMusic(track);
              setPickingMusic(false);
              setPreview(null);
              const fits = REEL_SECONDS.filter((value) => !track.durationMs || track.durationMs >= value * 1000);
              setSeconds(fits.includes(15) ? 15 : (fits.at(-1) ?? 7));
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-slate-900">Caption</h3>
          <div className="flex items-center gap-2">
            <select
              value={lang ?? ""}
              onChange={(event) => setLang((event.target.value || null) as CaptionLang | null)}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
              aria-label="Caption language"
            >
              <option value="">Usual language</option>
              {LANGS.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </select>
            <Button type="button" size="sm" variant="outline" disabled={drafting || (!listing && (!image || tooSmall))} onClick={() => void draft()}>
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
            listing
              ? `Write a caption, or draft one with AI from ${listing.code}'s details. Ending with "DM ${listing.code}" lets the assistant answer DMs about it.`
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
            <Input type="datetime-local" value={at} onChange={(event) => setAt(event.target.value)} className="w-auto" aria-label="Post at" />
          ) : null}
        </div>
        {when === "later" ? <p className="text-xs text-slate-500">At least 5 minutes from now, within 75 days. Your device&apos;s time.</p> : null}
      </section>

      <div className="flex justify-end border-t border-slate-100 pt-4">
        <Button
          disabled={saving || pickingMusic || !image || tooSmall || !caption.trim() || Boolean(captionError) || (when === "later" && !at)}
          onClick={() => void submit()}
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          {music ? (when === "now" ? "Post Reel now" : "Schedule Reel") : when === "now" ? "Post now" : "Schedule post"}
        </Button>
      </div>
    </div>
  );
}

function BackButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
      <ArrowLeft className="size-4" /> {children}
    </button>
  );
}
