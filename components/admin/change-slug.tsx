"use client";

import { Loader2, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useConfigActions, type HotelConfig } from "@/lib/admin";
import { SLUG_PATTERN, slugify, slugTyping } from "@/lib/slug";
import { useAdminScope, useScopeWords } from "./scope";

/** The business's address with a Change button. Renaming the business never changes it. */
export function ChangeSlug({ config }: { config: HotelConfig }) {
  const { hotel } = config;
  const { base } = useAdminScope();
  const words = useScopeWords();
  const router = useRouter();
  const actions = useConfigActions(hotel.slug);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const next = slugify(draft);
  const suggestion = slugify(hotel.name);
  const valid = SLUG_PATTERN.test(next) && next !== hotel.slug;

  function start() {
    setDraft(suggestion !== hotel.slug ? suggestion : hotel.slug);
    setOpen(true);
  }

  function save() {
    actions.slug.mutate(next, {
      onSuccess: (updated) => {
        setOpen(false);
        toast.success(`Address changed to ${updated.hotel.slug}`);
        router.replace(`${base}/${updated.hotel.slug}`);
      },
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <>
      <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-slate-500">
        {hotel.slug}
        <button
          type="button"
          onClick={start}
          className="inline-flex items-center gap-1 rounded px-1 font-sans text-[11px] text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
        >
          <Pencil className="size-3" />
          Change
        </button>
      </p>
      <Dialog open={open} onOpenChange={(value) => (value ? null : setOpen(false))}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Change {words.one} address</DialogTitle>
            <DialogDescription>
              The address (slug) is used in this {words.one}&apos;s chat widget link, its webhook URL and admin links.
            </DialogDescription>
          </DialogHeader>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">New address</span>
            <input
              className="field font-mono"
              value={draft}
              autoFocus
              onChange={(event) => setDraft(slugTyping(event.target.value))}
              onKeyDown={(event) => {
                if (event.key === "Enter" && valid && !actions.slug.isPending) save();
              }}
            />
            <span className="block text-xs text-slate-500">
              {next && !SLUG_PATTERN.test(next) ? "Use 3–50 lowercase letters, digits or dashes." : `Now: ${hotel.slug}`}
            </span>
          </label>
          <ul className="list-disc space-y-1 rounded-lg bg-amber-50/70 px-4 py-3 pl-8 text-xs text-amber-900">
            <li>
              Links with <span className="font-mono">{hotel.slug}</span> keep working, including a chat widget already on a
              website.
            </li>
            <li>
              The webhook URL on the Channels tab changes. Meta keeps the old one until you press Verify &amp; save there;
              messages arrive either way.
            </li>
            <li>Update any copy of the old link you share from now on.</li>
          </ul>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={actions.slug.isPending}>
              Cancel
            </Button>
            <Button onClick={save} disabled={!valid || actions.slug.isPending}>
              {actions.slug.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Change address
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
