"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { Camera, Check, ExternalLink, ImageOff, Loader2, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ToggleRow } from "@/components/admin/form";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { mediaSrc } from "@/lib/config";
import {
  byGroup,
  INSTAGRAM_BATCH,
  useInstagramActions,
  useProductActions,
  useProductCodes,
  type ImportRow,
  type InstagramDraft,
  type InstagramPostLink,
  type InstagramPostSummary,
  type InstagramSaveResult,
  type ProductSetup,
} from "@/lib/products";
import { cn } from "@/lib/utils";
import { TypeSelect } from "./import-sheet";

type Step = "posts" | "reading" | "review" | "saving" | "done";

const TITLES: Record<Step, string> = {
  posts: "Import from Instagram",
  reading: "Reading your posts…",
  review: "Check each product",
  saving: "Saving…",
  done: "Import finished",
};
/** Posts read at the same time. */
const PARALLEL = 3;
/** Roughly how long one post takes to read (copy the photos, then AI), for the wait shown. */
const SECONDS_PER_POST = 5;

/** "about 10 seconds" / "about 2 minutes" for the posts still to read. */
function timeLeft(left: number): string {
  const seconds = Math.max(SECONDS_PER_POST, Math.ceil(left / PARALLEL) * SECONDS_PER_POST);
  return seconds < 90 ? `about ${seconds} seconds left` : `about ${Math.round(seconds / 60)} minutes left`;
}
/** Mirrors PRODUCT_LIMITS.photos in the API. */
const MAX_PHOTOS = 8;

const FIELDS = ["code", "name", "type", "price", "offerPrice", "size", "colour"] as const;
type Field = (typeof FIELDS)[number];

interface Entry {
  draft: InstagramDraft;
  /** "new", or the id of the product the post shows. */
  target: string;
  fields: Record<Field, string>;
  problem: string | null;
}

const count = (number: number, word: string) => `${number.toLocaleString("en-IN")} ${word}${number === 1 ? "" : "s"}`;

function entryOf(draft: InstagramDraft): Entry {
  const fields = Object.fromEntries(FIELDS.map((field) => [field, draft.cells[field] ?? ""])) as Record<Field, string>;
  return {
    draft,
    target: draft.match?.productId ?? "new",
    fields,
    problem: null,
  };
}

function linkOf(draft: InstagramDraft): InstagramPostLink {
  return {
    mediaId: draft.mediaId,
    permalink: draft.permalink,
    mediaType: draft.mediaType,
    photoFileIds: draft.photos.map((photo) => photo.fileId),
    photoColours: draft.photos.flatMap((photo) =>
      photo.colour ? [{ fileId: photo.fileId, colour: photo.colour }] : [],
    ),
  };
}

/** The shop's own posts into hidden products, or onto products it has. */
export function InstagramImportSheet({
  slug,
  setup,
  onClose,
  startWith,
  onSaved,
}: {
  slug: string;
  setup: ProductSetup;
  onClose: () => void;
  /** One post to read straight away (from the Posts page), skipping the grid. */
  startWith?: string;
  /** What was saved, e.g. so the Posts page can show the new product. */
  onSaved?: (results: InstagramSaveResult[]) => void;
}) {
  const instagram = useInstagramActions(slug);
  const actions = useProductActions(slug);
  const codes = useProductCodes(slug).data ?? [];
  const typeOptions = byGroup(setup.types.filter((type) => type.enabled));

  const [step, setStep] = useState<Step>(startWith ? "reading" : "posts");
  const feed = useInfiniteQuery({
    queryKey: ["products", slug, "instagram", "posts"],
    queryFn: ({ pageParam }) => instagram.posts(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
    // Meta's photo links expire: always fresh when the sheet opens.
    staleTime: 0,
    gcTime: 0,
  });
  const posts: InstagramPostSummary[] = feed.data?.pages.flatMap((page) => page.posts) ?? [];
  const loading = feed.isFetching;
  const loadError = feed.error?.message ?? null;
  const [selected, setSelected] = useState<string[]>(startWith ? [startWith] : []);
  const [useAi, setUseAi] = useState(true);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [readFailures, setReadFailures] = useState<Array<{ mediaId: string; reason: string }>>([]);
  const [readCount, setReadCount] = useState(0);
  const [results, setResults] = useState<InstagramSaveResult[]>([]);

  function toggle(id: string) {
    setSelected((now) => {
      if (now.includes(id)) return now.filter((item) => item !== id);
      if (now.length >= INSTAGRAM_BATCH) {
        toast.error(`Pick up to ${INSTAGRAM_BATCH} posts at a time.`);
        return now;
      }
      return [...now, id];
    });
  }

  async function read(ids: string[]) {
    const queue = [...ids];
    const drafts = new Map<string, InstagramDraft>();
    const failures: Array<{ mediaId: string; reason: string }> = [];
    const worker = async () => {
      for (let id = queue.shift(); id; id = queue.shift()) {
        try {
          drafts.set(id, await instagram.read(id, useAi));
        } catch (error) {
          failures.push({ mediaId: id, reason: (error as Error).message });
        }
        setReadCount((done) => done + 1);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    // In the order the owner sees them in the grid.
    setEntries(ids.flatMap((id) => (drafts.has(id) ? [entryOf(drafts.get(id) as InstagramDraft)] : [])));
    setReadFailures(failures);
    setStep("review");
  }

  async function readAll() {
    setStep("reading");
    setReadCount(0);
    await read(selected);
  }

  // Opened for one post: read it at once (once, even when React runs effects twice).
  const started = useRef(false);
  useEffect(() => {
    if (!startWith || started.current) return;
    started.current = true;
    void read([startWith]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for the post it opened with
  }, [startWith]);

  function change(index: number, patch: Partial<Entry> | ((entry: Entry) => Partial<Entry>)) {
    setEntries((now) =>
      now.map((entry, at) =>
        at === index
          ? {
              ...entry,
              ...(typeof patch === "function" ? patch(entry) : patch),
              problem: null,
            }
          : entry,
      ),
    );
  }

  /** New products go through the same check as an Excel file, so the rules are the same. */
  async function save() {
    const fresh = entries.map((entry, index) => ({ entry, index })).filter(({ entry }) => entry.target === "new");
    const rows: ImportRow[] = fresh.map(({ entry }, at) => ({
      row: at + 1,
      cells: Object.fromEntries(Object.entries(entry.fields).filter(([, value]) => value.trim())),
      details: entry.draft.details,
    }));
    const problems = new Map<number, string>();
    const create: Parameters<typeof instagram.save>[0]["create"] = [];
    if (rows.length) {
      let plan;
      try {
        plan = await actions.checkImport.mutateAsync({
          rows,
          defaultType: null,
          typeNames: {},
        });
      } catch (error) {
        toast.error((error as Error).message);
        return;
      }
      for (const error of plan.errors) {
        for (const row of error.rows) problems.set(fresh[row - 1].index, error.reason);
      }
      for (const product of plan.products) {
        const { index, entry } = fresh[product.rows[0] - 1];
        if (!product.isNew) {
          problems.set(index, `Code ${product.code} is already in your shop. Choose it under “This post shows”.`);
        } else if (!product.price) {
          problems.set(index, "Type the price.");
        } else if (!product.name) {
          problems.set(index, "Type the name.");
        } else {
          create.push({
            item: {
              isNew: true,
              code: product.code,
              type: product.type,
              name: product.name,
              description: product.description,
              price: product.price,
              offerPrice: product.offerPrice,
              attributes: product.attributes,
              variants: product.variants,
            },
            post: linkOf(entry.draft),
          });
        }
      }
    }
    if (problems.size) {
      setEntries((now) =>
        now.map((entry, index) => ({
          ...entry,
          problem: problems.get(index) ?? null,
        })),
      );
      toast.error(`${count(problems.size, "post")} need${problems.size === 1 ? "s" : ""} a fix. See the red notes.`);
      return;
    }
    const link = entries
      .filter((entry) => entry.target !== "new")
      .map((entry) => ({ productId: entry.target, post: linkOf(entry.draft) }));

    setStep("saving");
    try {
      const saved = await instagram.save({ create, link });
      setResults(saved.results);
      setStep("done");
      onSaved?.(saved.results);
    } catch (error) {
      toast.error((error as Error).message);
      setStep("review");
    }
    void actions.refresh();
  }

  const reading = step === "reading" || step === "saving";
  const failed = results.filter((result) => result.status === "failed");
  const nameOf = (mediaId: string) => {
    const caption = posts.find((post) => post.id === mediaId)?.caption;
    return caption ? `“${caption.split("\n")[0].slice(0, 40)}”` : "A post";
  };

  return (
    <Sheet open onOpenChange={(open) => (open || reading ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-3xl">
        <SheetHeader className="border-b px-5 py-4 pr-14">
          <SheetTitle className="text-lg">{TITLES[step]}</SheetTitle>
          <SheetDescription>
            {step === "posts"
              ? "Pick the posts that show products. Price, sizes and fabric are read from the caption."
              : step === "review"
                ? "New products are saved hidden. Turn each one on after checking its stock."
                : " "}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {step === "posts" ? (
            <>
              {loadError ? <p className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{loadError}</p> : null}
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {posts.map((post) => {
                  const ticked = selected.includes(post.id);
                  return (
                    <li key={post.id}>
                      <button
                        type="button"
                        aria-pressed={ticked}
                        aria-label={`${ticked ? "Unselect" : "Select"} ${post.caption?.slice(0, 60) ?? "post"}`}
                        onClick={() => toggle(post.id)}
                        className={cn(
                          "relative block aspect-square w-full overflow-hidden rounded-lg bg-slate-100 ring-offset-2",
                          ticked && "ring-2 ring-indigo-600",
                        )}
                      >
                        <Thumbnail url={post.thumbnailUrl} />
                        {ticked ? (
                          <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-indigo-600 text-white">
                            <Check className="size-4" />
                          </span>
                        ) : null}
                        {post.isReel || post.photoCount > 1 ? (
                          <span className="absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white">
                            {post.isReel ? "Reel" : `${post.photoCount} photos`}
                          </span>
                        ) : null}
                        {post.linked ? (
                          <span className="absolute inset-x-0 bottom-0 truncate bg-emerald-700/90 px-1.5 py-1 text-left text-[11px] font-medium text-white">
                            Imported · {post.linked.code}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {loading ? (
                <p className="flex items-center justify-center gap-2 py-6 text-sm text-slate-500">
                  <Loader2 className="size-4 animate-spin" /> Loading posts…
                </p>
              ) : !posts.length && !loadError ? (
                <p className="py-10 text-center text-sm text-slate-500">No posts on this Instagram account yet.</p>
              ) : feed.hasNextPage ? (
                <div className="text-center">
                  <Button variant="outline" onClick={() => void feed.fetchNextPage()}>
                    Show older posts
                  </Button>
                </div>
              ) : null}
              <div className="rounded-xl border border-slate-200">
                <ToggleRow
                  title="Read the photos with AI"
                  description="Suggests the type, name and details. Uses today's 100 photo reads; past that, only the caption is used."
                  checked={useAi}
                  onChange={setUseAi}
                />
              </div>
            </>
          ) : null}

          {step === "reading" || step === "saving" ? (
            <div className="space-y-4 py-10 text-center">
              {step === "reading" ? (
                <>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={selected.length}
                    aria-valuenow={readCount}
                    className="h-2 overflow-hidden rounded-full bg-slate-100"
                  >
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-[width]"
                      style={{
                        width: `${(readCount / selected.length) * 100}%`,
                      }}
                    />
                  </div>
                  <p className="text-sm text-slate-600">
                    {readCount} of {count(selected.length, "post")}
                    {readCount < selected.length ? ` · ${timeLeft(selected.length - readCount)}` : ""}
                  </p>
                </>
              ) : (
                <Loader2 className="mx-auto size-6 animate-spin text-slate-400" />
              )}
              <p className="text-xs text-slate-500">Keep this page open.</p>
            </div>
          ) : null}

          {step === "review" ? (
            <>
              {readFailures.length ? (
                <ul className="space-y-1 rounded-xl border border-rose-200 bg-rose-50/50 p-4 text-sm text-rose-800">
                  {readFailures.map((failure) => (
                    <li key={failure.mediaId}>
                      {nameOf(failure.mediaId)}: {failure.reason}
                    </li>
                  ))}
                </ul>
              ) : null}
              {entries.map((entry, index) => (
                <Review
                  key={entry.draft.mediaId}
                  entry={entry}
                  codes={codes}
                  typeOptions={typeOptions}
                  onChange={(patch) => change(index, patch)}
                />
              ))}
            </>
          ) : null}

          {step === "done" ? (
            <>
              <div className="grid grid-cols-3 gap-3 text-center">
                <Total number={results.filter((result) => result.status === "created").length} label="new, hidden" />
                <Total number={results.filter((result) => result.status === "linked").length} label="linked" />
                <Total number={failed.length} label="not saved" bad={failed.length > 0} />
              </div>
              {failed.length ? (
                <ul className="space-y-1 rounded-xl border border-rose-200 bg-rose-50/50 p-4 text-sm text-rose-800">
                  {failed.map((result) => (
                    <li key={result.mediaId}>
                      {result.code ?? nameOf(result.mediaId)}: {result.reason}
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="rounded-xl border border-slate-200 p-4 text-sm text-slate-600">
                New products are hidden. Open each one, check the sizes in stock and turn on “Show to customers”.
                Customers who share these posts or comment on them now get the product&apos;s details.
              </p>
            </>
          ) : null}
        </div>

        <div className="flex items-center gap-3 border-t bg-slate-50/60 px-5 py-4">
          <p className="min-w-0 flex-1 text-xs text-slate-500" role="status">
            {step === "posts" ? count(selected.length, "post") + " picked" : null}
            {step === "review" ? count(entries.length, "post") : null}
          </p>
          {step === "posts" || step === "done" ? (
            <Button variant={step === "done" ? "default" : "ghost"} onClick={onClose}>
              {step === "done" ? "Done" : "Cancel"}
            </Button>
          ) : null}
          {step === "posts" ? (
            <Button disabled={!selected.length} onClick={() => void readAll()}>
              {useAi ? <Sparkles className="size-4" /> : <Camera className="size-4" />}
              Read {count(selected.length, "post")}
            </Button>
          ) : null}
          {step === "review" ? (
            <>
              <Button variant="ghost" disabled={actions.checkImport.isPending} onClick={() => setStep("posts")}>
                Back
              </Button>
              <Button disabled={!entries.length || actions.checkImport.isPending} onClick={() => void save()}>
                {actions.checkImport.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                Save {count(entries.length, "post")}
              </Button>
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Review({
  entry,
  codes,
  typeOptions,
  onChange,
}: {
  entry: Entry;
  codes: Array<{ id: string; code: string; name: string; photos: number }>;
  typeOptions: ReturnType<typeof byGroup>;
  onChange: (patch: Partial<Entry> | ((entry: Entry) => Partial<Entry>)) => void;
}) {
  const { draft, fields } = entry;
  const set = (field: Field) => (value: string) => onChange((now) => ({ fields: { ...now.fields, [field]: value } }));
  const existing = codes.find((product) => product.id === entry.target);
  const room = existing ? Math.max(0, MAX_PHOTOS - existing.photos) : 0;

  return (
    <section
      className={cn(
        "space-y-3 rounded-xl border p-4",
        entry.problem ? "border-rose-300 bg-rose-50/30" : "border-slate-200",
      )}
    >
      <div className="flex gap-3">
        <div className="flex shrink-0 gap-1">
          {draft.photos.slice(0, 3).map((photo) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={photo.fileId}
              src={mediaSrc(photo.url)}
              alt=""
              className="size-16 rounded-lg bg-slate-100 object-cover"
            />
          ))}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="line-clamp-2 text-xs text-slate-600">{draft.caption ?? "No caption"}</p>
          {draft.permalink ? (
            <a
              href={draft.permalink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-indigo-700 hover:underline"
            >
              Open on Instagram <ExternalLink className="size-3" />
            </a>
          ) : null}
        </div>
      </div>

      <label className="block space-y-1.5 text-sm font-medium text-slate-700">
        This post shows
        <select className="field" value={entry.target} onChange={(event) => onChange({ target: event.target.value })}>
          <option value="new">A new product</option>
          {codes.map((product) => (
            <option key={product.id} value={product.id}>
              {product.code} · {product.name}
            </option>
          ))}
        </select>
      </label>

      {entry.target === "new" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            Type
            <TypeSelect groups={typeOptions} value={fields.type} label="Type" onChange={set("type")} />
          </label>
          <Text label="Name" value={fields.name} onChange={set("name")} placeholder="Floral Anarkali Kurti" />
          <Text label="Price (₹)" value={fields.price} onChange={set("price")} inputMode="decimal" />
          <Text
            label="Offer price (₹, optional)"
            value={fields.offerPrice}
            onChange={set("offerPrice")}
            inputMode="decimal"
          />
          <Text label="Sizes" value={fields.size} onChange={set("size")} placeholder="S, M, L, XL" />
          <Text
            label="Colours (optional)"
            value={fields.colour}
            onChange={set("colour")}
            placeholder="Maroon, Mustard"
          />
          <Text label="Code (optional)" value={fields.code} onChange={set("code")} placeholder="Given automatically" />
        </div>
      ) : existing ? (
        <p className="text-sm text-slate-600">
          {draft.match?.linked && draft.match.productId === entry.target
            ? `Already linked to ${existing.code}. Nothing changes.`
            : room
              ? `Adds ${count(Math.min(room, draft.photos.length), "photo")} to ${existing.code}. Its price and stock stay as they are.`
              : `${existing.code} has ${MAX_PHOTOS} photos already: only the link is added.`}
        </p>
      ) : null}

      {draft.notes.map((note) => (
        <p key={note} className="text-xs text-amber-700">
          {note}
        </p>
      ))}
      {entry.problem ? <p className="text-xs font-medium text-rose-700">{entry.problem}</p> : null}
    </section>
  );
}

function Text({
  label,
  value,
  onChange,
  placeholder,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputMode?: "decimal";
}) {
  return (
    <label className="space-y-1.5 text-sm font-medium text-slate-700">
      {label}
      <input
        className="field"
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

/** Meta's links expire and may refuse other sites: a plain box stands in. */
function Thumbnail({ url }: { url: string | null }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) {
    return (
      <span className="grid size-full place-items-center text-slate-400">
        <ImageOff className="size-5" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className="size-full object-cover"
    />
  );
}

function Total({ number, label, bad = false }: { number: number; label: string; bad?: boolean }) {
  return (
    <div className="rounded-xl border border-slate-200 px-2 py-3">
      <p className={bad ? "text-2xl font-semibold text-rose-700" : "text-2xl font-semibold text-slate-800"}>
        {number.toLocaleString("en-IN")}
      </p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}
