"use client";

import { Loader2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Panel, Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Field } from "@/components/admin/form";
import { useMetaApp, useMetaAppActions, type MetaAppStatus } from "@/lib/meta-app";

/**
 * The Meta app one hotel or shop connects WhatsApp and Instagram through. The
 * API checks the pair with Meta before saving it, and never sends the secret
 * back. Shown to owners in both apps and to platform admins.
 */
export function MetaAppPanel({ slug }: { slug: string }) {
  const { data, error } = useMetaApp(slug);
  if (error) return <Panel className="p-5 text-sm text-destructive">{error.message}</Panel>;
  if (!data) return <Skeleton className="h-72 rounded-2xl" />;
  return <MetaAppForm key={`${slug}:${data.appId}:${data.secretPreview}`} slug={slug} status={data} />;
}

function MetaAppForm({ slug, status }: { slug: string; status: MetaAppStatus }) {
  const { save, clear } = useMetaAppActions(slug);
  const [appId, setAppId] = useState(status.appId ?? "");
  const [appSecret, setAppSecret] = useState("");
  const [removing, setRemoving] = useState(false);
  const changing = appId.trim() !== "" && appId.trim() !== status.appId;

  function submit() {
    if (!/^\d{5,25}$/.test(appId.trim())) return void toast.error("The app id is digits only.");
    if (!/^[A-Za-z0-9]{16,128}$/.test(appSecret.trim())) {
      return void toast.error("Paste the app secret exactly as Meta shows it.");
    }
    save.mutate(
      { appId: appId.trim(), appSecret: appSecret.trim() },
      {
        onSuccess: ({ name }) => toast.success(name ? `Verified with Meta: ${name}` : "Verified with Meta and saved"),
        onError: (error) => toast.error(error.message),
      },
    );
  }

  return (
    <Panel
      title="Meta app"
      description="The app from Meta for Developers that WhatsApp and Instagram connect through."
      action={
        status.source === "own" && !status.unreadable ? (
          <Pill tone="emerald">Verified</Pill>
        ) : status.source === "shared" ? (
          <Pill>Using the shared app</Pill>
        ) : (
          <Pill>{status.unreadable ? "Needs attention" : "Not set"}</Pill>
        )
      }
    >
      {!status.encryptionConfigured ? (
        <p className="border-b border-slate-100 bg-rose-50 px-5 py-3 text-xs text-rose-800">
          Secrets can&apos;t be stored yet: the server has no encryption key.
        </p>
      ) : null}
      <form
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="App id" hint="Meta for Developers → your app → App settings → Basic.">
            <input
              className="field font-mono text-xs"
              name="meta-app-id"
              inputMode="numeric"
              autoComplete="off"
              value={appId}
              onChange={(event) => setAppId(event.target.value)}
            />
          </Field>
          <Field label="App secret" hint="Stored encrypted and never shown again.">
            <input
              className="field font-mono text-xs"
              name="meta-app-secret"
              type="password"
              autoComplete="new-password"
              placeholder={status.secretPreview ? `•••••••• ${status.secretPreview} (saved)` : ""}
              value={appSecret}
              onChange={(event) => setAppSecret(event.target.value)}
            />
          </Field>
          {status.unreadable ? (
            <p className="text-xs text-rose-700 sm:col-span-2">
              The saved secret can&apos;t be decrypted with the server&apos;s current key. Paste it again.
            </p>
          ) : null}
          {changing ? (
            <p className="flex gap-2 text-xs text-amber-800 sm:col-span-2">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              WhatsApp and Instagram need access tokens from this app, and its webhooks must be registered. Until then,
              messages won&apos;t arrive.
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
          <span className="text-xs text-slate-500">
            Both values are checked with Meta before saving.
          </span>
          <div className="ml-auto flex gap-2">
            {status.source === "own" ? (
              <Button type="button" variant="ghost" onClick={() => setRemoving(true)}>
                Remove
              </Button>
            ) : null}
            <Button type="submit" disabled={!appId.trim() || !appSecret.trim() || !status.encryptionConfigured || save.isPending}>
              {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Verify &amp; save
            </Button>
          </div>
        </div>
      </form>

      <Dialog open={removing} onOpenChange={setRemoving}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove this Meta app?</DialogTitle>
            <DialogDescription>
              WhatsApp and Instagram messages that come through this app will stop arriving.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRemoving(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={clear.isPending}
              onClick={() =>
                clear.mutate(undefined, {
                  onSuccess: () => {
                    toast.success("Meta app removed");
                    setRemoving(false);
                  },
                  onError: (error) => toast.error(error.message),
                })
              }
            >
              Remove
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
