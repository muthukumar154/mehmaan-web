"use client";

import { CalendarClock, ExternalLink, Link2, Loader2, Megaphone, Music2, PackagePlus, Plus, RotateCcw, Settings2, Tag, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { canManage, EmptyState, PageBody, PageHeader, Panel, Pill } from "@/components/shell/page";
import { useHotel } from "@/components/shell/hotel-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { mediaSrc } from "@/lib/config";
import {
  CAPTION_MAX,
  usePostActions,
  usePosts,
  type PostSettings,
  type PostTab,
  type ShopPost,
} from "@/lib/posts";
import { cn } from "@/lib/utils";
import { InstagramImportSheet } from "@/components/products/instagram-import-sheet";
import { useProductSetup } from "@/lib/products";
import { ComposerSheet, ProductPicker } from "./composer-sheet";

const TABS: Array<{ key: PostTab; label: string }> = [
  { key: "scheduled", label: "Scheduled" },
  { key: "published", label: "Published" },
  { key: "failed", label: "Failed" },
];

const isTab = (value: string | null): value is PostTab =>
  value === "scheduled" || value === "published" || value === "failed";

const time = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(
    new Date(iso),
  );

/** A datetime-local value for an ISO time, in the device's time. */
function localValue(iso: string): string {
  const at = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

/** The Posts page: product photos posted to the shop's Instagram, now or later. */
export function Posts() {
  const { hotel } = useHotel();
  const params = useSearchParams();
  const asked = params.get("tab");
  const [tab, setTab] = useState<PostTab>(isTab(asked) ? asked : "scheduled");
  const [composing, setComposing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const owner = canManage(hotel.role);
  const { data, isPending, dataUpdatedAt } = usePosts(hotel.slug, tab, owner);

  if (!owner) {
    return (
      <PageBody>
        <EmptyState
          icon={Megaphone}
          title="Only the shop owner can post"
          description="Ask the owner to post products to Instagram from this page."
        />
      </PageBody>
    );
  }

  const connected = data?.instagram.connected ?? true;
  const counts = data?.counts;

  return (
    <PageBody>
      <PageHeader
        title="Posts"
        description="Post a photo to your Instagram, or a photo with music as a Reel, now or at a set time. Comments on these posts get the product's replies, like posts you imported."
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
            title={
              tab === "scheduled" ? "Nothing scheduled" : tab === "published" ? "No posts yet" : "No failed posts"
            }
            description={tab === "failed" ? "Posts that couldn't be made show here, with the reason." : "Press New post to post a product."}
          />
        )}
      </Panel>

      {composing ? <ComposerSheet slug={hotel.slug} onClose={() => setComposing(false)} /> : null}
    </PageBody>
  );
}

/** `checkedAt`: when the list was read, so a due post shows as going out. */
function PostRow({ slug, post, checkedAt }: { slug: string; post: ShopPost; checkedAt: number }) {
  const actions = usePostActions(slug);
  const [editing, setEditing] = useState(false);
  const [linking, setLinking] = useState(false);
  const [making, setMaking] = useState(false);
  const retrying = post.status === "scheduled" && post.attempts > 0;
  const going = post.status === "publishing" || (post.status === "scheduled" && Date.parse(post.scheduledFor) <= checkedAt);
  // Waiting, failed or published posts can take a product (not one going out right now, or cancelled).
  const canLink = post.status === "published" || post.status === "failed" || (post.status === "scheduled" && !going);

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
            {post.product ? `${post.product.code} · ${post.product.name}` : post.kind === "reel" ? "Reel" : "Photo post"}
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
              {[post.music.title, post.music.artist, post.reelSeconds ? `${post.reelSeconds}s` : null]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </p>
        ) : null}
        {editing ? (
          <EditPost slug={slug} post={post} onDone={() => setEditing(false)} />
        ) : (
          <p className="line-clamp-2 whitespace-pre-line text-sm text-slate-600">{post.caption}</p>
        )}
        {linking ? (
          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <p className="text-xs text-slate-500">
              {post.status === "published"
                ? "Pick the product in this post. It shows on that product, and comments on the post get its replies."
                : "Pick the product in this post. It is linked when the post goes out."}
            </p>
            <ProductPicker
              slug={slug}
              autoFocus
              onPick={(item) =>
                void run(
                  actions.setProduct
                    .mutateAsync({ id: post.id, productId: item.id, previous: post.product?.id ?? null })
                    .then(() => setLinking(false)),
                  `Linked to ${item.code}.`,
                )
              }
            />
            <Button size="sm" variant="ghost" onClick={() => setLinking(false)}>
              Back
            </Button>
          </div>
        ) : null}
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
        {canLink && !linking && !editing ? (
          post.product ? (
            <div className="flex items-center gap-1">
              <Button size="sm" variant="outline" onClick={() => setLinking(true)}>
                <Tag className="size-4" /> Change product
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label="Unlink the product"
                title="Unlink the product"
                disabled={actions.setProduct.isPending}
                onClick={() =>
                  void run(
                    actions.setProduct.mutateAsync({ id: post.id, productId: null, previous: post.product?.id ?? null }),
                    "Product unlinked.",
                  )
                }
              >
                <X className="size-4" />
              </Button>
            </div>
          ) : (
            <>
              <Button size="sm" variant="outline" onClick={() => setLinking(true)}>
                <Link2 className="size-4" /> Link product
              </Button>
              {post.status === "published" && post.mediaId ? (
                <Button size="sm" variant="ghost" onClick={() => setMaking(true)}>
                  <PackagePlus className="size-4" /> Make a product
                </Button>
              ) : null}
            </>
          )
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
          <Button
            size="sm"
            disabled={actions.retry.isPending}
            onClick={() => void run(actions.retry.mutateAsync(post.id), "Trying again…")}
          >
            {actions.retry.isPending ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
            Try again
          </Button>
        ) : null}
      </div>
      {making && post.mediaId ? (
        <MakeProduct
          slug={slug}
          mediaId={post.mediaId}
          onClose={() => setMaking(false)}
          onMade={(productId) =>
            void run(
              actions.setProduct.mutateAsync({ id: post.id, productId, previous: null }),
              "The post now shows its new product.",
            )
          }
        />
      ) : null}
    </li>
  );
}

/**
 * "Make a product from this post": the Products page's Instagram import, opened
 * on this one post. AI reads it into a draft the owner checks before saving.
 */
function MakeProduct({
  slug,
  mediaId,
  onClose,
  onMade,
}: {
  slug: string;
  mediaId: string;
  onClose: () => void;
  onMade: (productId: string) => void;
}) {
  const setup = useProductSetup(slug).data;
  if (!setup) return null;
  return (
    <InstagramImportSheet
      slug={slug}
      setup={setup}
      startWith={mediaId}
      onClose={onClose}
      onSaved={(results) => {
        const made = results.find((result) => result.mediaId === mediaId && result.productId);
        if (made?.productId) onMade(made.productId);
      }}
    />
  );
}

export function EditPost({ slug, post, onDone }: { slug: string; post: ShopPost; onDone: () => void }) {
  const actions = usePostActions(slug);
  const [caption, setCaption] = useState(post.caption);
  const [at, setAt] = useState(() => localValue(post.scheduledFor));

  async function save() {
    try {
      const scheduledFor = new Date(at).toISOString();
      await actions.update.mutateAsync({
        id: post.id,
        ...(caption !== post.caption ? { caption } : {}),
        ...(scheduledFor !== new Date(post.scheduledFor).toISOString() ? { scheduledFor } : {}),
      });
      toast.success("Post changed.");
      onDone();
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : "The post couldn't be changed.");
    }
  }

  return (
    <div className="space-y-2 pt-1">
      <Textarea value={caption} onChange={(event) => setCaption(event.target.value)} rows={6} maxLength={CAPTION_MAX} />
      <div className="flex flex-wrap items-center gap-2">
        <Input type="datetime-local" value={at} onChange={(event) => setAt(event.target.value)} className="w-auto" />
        <Button size="sm" disabled={actions.update.isPending} onClick={() => void save()}>
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          Back
        </Button>
      </div>
    </div>
  );
}

export function SettingsPanel({ slug, settings, onDone }: { slug: string; settings: PostSettings; onDone: () => void }) {
  const actions = usePostActions(slug);
  const [hashtags, setHashtags] = useState(settings.hashtags.join(" "));
  const [phone, setPhone] = useState(settings.alertPhone ?? "");
  const [template, setTemplate] = useState(settings.alertTemplate ?? "");
  const [language, setLanguage] = useState(settings.alertTemplateLanguage ?? "en");

  async function save() {
    try {
      await actions.saveSettings.mutateAsync({
        hashtags: hashtags.split(/[\s,]+/).filter(Boolean),
        alertPhone: phone.trim() || null,
        alertTemplate: template.trim() || null,
        alertTemplateLanguage: template.trim() ? language.trim() || "en" : null,
      });
      toast.success("Post settings saved.");
      onDone();
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : "The settings couldn't be saved.");
    }
  }

  return (
    <Panel title="Post settings" description="Used for every new post.">
      <div className="grid gap-5 p-5 sm:grid-cols-2">
        <label className="space-y-1.5 sm:col-span-2">
          <span className="text-sm font-medium text-slate-900">Your hashtags</span>
          <Input value={hashtags} onChange={(event) => setHashtags(event.target.value)} placeholder="#rebelstore #kurti" />
          <span className="block text-xs text-slate-500">Added first to every AI caption draft. Up to 30.</span>
        </label>
        <div className="space-y-1 sm:col-span-2">
          <p className="text-sm font-medium text-slate-900">WhatsApp alert when a post fails</p>
          <p className="text-xs text-slate-500">
            Failed posts are always shown here and emailed to the shop email. For WhatsApp too, add your own number and
            an approved message template on the shop&apos;s WhatsApp account, with two variables: the product code and
            the reason.
          </p>
        </div>
        <label className="space-y-1.5">
          <span className="text-xs font-medium text-slate-700">Your WhatsApp number</span>
          <Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="919876543210" inputMode="tel" />
        </label>
        <div className="grid grid-cols-[1fr_90px] gap-2">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Template name</span>
            <Input value={template} onChange={(event) => setTemplate(event.target.value)} placeholder="post_failed" />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Language</span>
            <Input value={language} onChange={(event) => setLanguage(event.target.value)} placeholder="en" />
          </label>
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
        <Button variant="ghost" onClick={onDone}>
          Close
        </Button>
        <Button disabled={actions.saveSettings.isPending} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </Panel>
  );
}
