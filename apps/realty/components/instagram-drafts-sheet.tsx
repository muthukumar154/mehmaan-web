"use client";

import { ExternalLink, FilePlus2, Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { STATUS_LABEL, useInstagramDrafts, useInstagramPosts, type InstagramPost, type Listing } from "@/lib/realty";

const day = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date(iso)) : "";

/**
 * "From Instagram": new posts become draft listings by themselves (checked
 * every 15 minutes); older posts can be made into drafts here, one by one.
 */
export function InstagramDraftsSheet({
  slug,
  onOpenListing,
  onClose,
}: {
  slug: string;
  onOpenListing: (listing: Pick<Listing, "id">) => void;
  onClose: () => void;
}) {
  const posts = useInstagramPosts(slug, true);
  const drafts = useInstagramDrafts(slug);

  async function check() {
    try {
      const result = await drafts.check.mutateAsync();
      if (!result.connected) toast.error("Connect Instagram in Channels first.");
      else if (result.first) toast.success("Done. From now on, each new Instagram post becomes a draft listing.");
      else if (result.created.length)
        toast.success(`${result.created.length} new draft${result.created.length === 1 ? "" : "s"}: ${result.created.map((item) => item.code).join(", ")}`);
      else toast.success(result.failed ? `No new drafts; ${result.failed} post(s) couldn't be read.` : "No new posts since the last check.");
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : "Instagram couldn't be checked.");
    }
  }

  async function draft(item: InstagramPost) {
    try {
      const listing = await drafts.draft.mutateAsync(item.id);
      toast.success(`${listing.code} made as a draft. Check it and mark it Available.`);
      onOpenListing(listing);
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : "The draft couldn't be made.");
    }
  }

  const error = posts.error instanceof Error ? posts.error.message : null;
  return (
    <Sheet open onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>From Instagram</SheetTitle>
          <SheetDescription>
            Each new post on your Instagram becomes a draft listing with its photos and what the caption says (price,
            BHK, area). Drafts are never shown to customers: open one, fill in what&apos;s missing, and mark it Available.
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-4 pb-6">
          <Button variant="outline" disabled={drafts.check.isPending} onClick={() => void check()}>
            {drafts.check.isPending ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            Check for new posts now
          </Button>

          {posts.isPending ? (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="size-4 animate-spin" /> Reading your Instagram…
            </p>
          ) : error ? (
            <p className="text-sm text-destructive">
              {error}{" "}
              {/Connect Instagram/.test(error) ? (
                <Link href="/channels" className="font-medium underline">
                  Open Channels
                </Link>
              ) : null}
            </p>
          ) : posts.data?.posts.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {posts.data.posts.map((item) => (
                <li key={item.id} className="flex gap-3 rounded-xl border border-slate-200 p-2.5">
                  {item.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- Meta's short-lived link, shown only
                    <img src={item.thumbnailUrl} alt="" className="size-20 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="size-20 shrink-0 rounded-lg bg-slate-100" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex items-center gap-2 text-xs text-slate-500">
                      {day(item.postedAt)}
                      {item.isReel ? <Pill tone="indigo">Reel</Pill> : null}
                      {item.permalink ? (
                        <a href={item.permalink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:text-indigo-600">
                          Open <ExternalLink className="size-3" />
                        </a>
                      ) : null}
                    </p>
                    <p className="line-clamp-2 text-sm text-slate-700">{item.caption ?? "No caption"}</p>
                    {item.listing ? (
                      <button
                        type="button"
                        onClick={() => onOpenListing(item.listing as { id: string })}
                        className="text-xs font-medium text-indigo-600 hover:underline"
                      >
                        {item.madeHere ? "Posted from" : "Listing"} {item.listing.code} · {STATUS_LABEL[item.listing.status]}
                      </button>
                    ) : item.madeHere ? (
                      <p className="text-xs text-slate-500">Posted from the Posts page</p>
                    ) : (
                      <Button size="sm" variant="outline" disabled={drafts.draft.isPending} onClick={() => void draft(item)}>
                        {drafts.draft.isPending && drafts.draft.variables === item.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <FilePlus2 className="size-4" />
                        )}
                        Make a draft
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No posts on your Instagram yet.</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
