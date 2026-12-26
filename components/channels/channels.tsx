"use client";

import type { ReactNode } from "react";
import { InstagramLogo, WhatsAppLogo } from "@/components/brand/channel-logos";
import { Pill } from "@/components/shell/page";
import { Skeleton } from "@/components/ui/skeleton";
import { shortTime } from "@/lib/format";
import { useChannels } from "@/lib/workspace";
import { MetaAppPanel } from "./meta-app-panel";
import { VoiceCallsPanel } from "./voice-calls-panel";

/** Channel health, and the Meta app for those who may change it. */
export function Channels({
  slug,
  editable,
  voice = false,
}: {
  slug: string;
  editable: boolean;
  /** Shops: WhatsApp calls answered by the AI voice agent. */
  voice?: boolean;
}) {
  const { data, isPending } = useChannels(slug);
  if (isPending || !data) return <Skeleton className="h-64 rounded-2xl" />;

  const igExpiry = data.instagram.neverExpires
    ? "Token never expires"
    : data.instagram.expiresAt
      ? `Token expires ${shortTime(data.instagram.expiresAt)}`
      : null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {editable ? (
        <div className="md:col-span-2">
          <MetaAppPanel slug={slug} />
        </div>
      ) : null}
      <ChannelCard
        logo={<WhatsAppLogo className="size-7" />}
        name="WhatsApp"
        connected={data.whatsapp.enabled && data.whatsapp.credentials}
        detail={data.whatsapp.displayName ?? (data.whatsapp.phoneNumberId ? `Number ID ${data.whatsapp.phoneNumberId}` : null)}
        footnote={data.whatsapp.credentials ? "Access token stored securely" : "No access token yet"}
      />
      <ChannelCard
        logo={<InstagramLogo className="size-7" />}
        name="Instagram"
        connected={data.instagram.enabled && data.instagram.credentials}
        detail={data.instagram.username ? `@${data.instagram.username}` : null}
        footnote={igExpiry ?? (data.instagram.credentials ? "Token stored" : "No access token yet")}
      />
      {voice && data.whatsapp.enabled && data.whatsapp.credentials ? (
        <div className="md:col-span-2">
          <VoiceCallsPanel slug={slug} editable={editable} />
        </div>
      ) : null}
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/50 p-5 md:col-span-2">
        <p className="text-sm font-medium text-slate-700">Connecting a channel</p>
        <p className="mt-1 text-sm text-slate-500">
          After the Meta app is verified, your administrator adds the WhatsApp number or Instagram account and its access
          token. Tokens are encrypted and never shown here.
        </p>
      </div>
    </div>
  );
}

function ChannelCard({
  logo,
  name,
  connected,
  detail,
  footnote,
}: {
  logo: ReactNode;
  name: string;
  connected: boolean;
  detail: string | null;
  footnote: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
      <div className="flex items-start justify-between">
        <span className="grid size-12 place-items-center rounded-2xl bg-slate-50 ring-1 ring-slate-100">{logo}</span>
        {connected ? (
          <Pill tone="emerald">
            <span className="size-1.5 rounded-full bg-emerald-500" /> Connected
          </Pill>
        ) : (
          <Pill>Not connected</Pill>
        )}
      </div>
      <p className="mt-4 font-semibold text-slate-900">{name}</p>
      <p className="text-sm text-slate-500">{detail ?? "—"}</p>
      <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">{footnote}</p>
    </div>
  );
}
