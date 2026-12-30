"use client";

import { CheckCircle2, CircleMinus, Copy, Eye, EyeOff, Link2, Loader2, RefreshCw, TriangleAlert, XCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { InstagramLogo, WhatsAppLogo } from "@/components/brand/channel-logos";
import { MetaAppPanel } from "@/components/channels/meta-app-panel";
import { Panel, Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import {
  revealSecret,
  useChannelConnection,
  useConfigActions,
  useMetaConnect,
  type ChannelConnection,
  type ConnectionCheck,
  type HotelConfig,
  type MetaChannel,
  type SecretKey,
  type WebhookField,
} from "@/lib/admin";
import { cn } from "@/lib/utils";
import { Field, ToggleRow } from "../form";
import { RevealDialog, REVEAL_SECONDS } from "../secret-row";
import { EncryptionWarning } from "./booking";
import { useBusinessWords } from "../scope";
import { useHotel } from "@/components/shell/hotel-context";
import { industryOf } from "@/lib/industry";

/**
 * One card per channel; every setting appears once. Save stores the plain
 * settings and, when the ids or token changed, verifies them with Meta first
 * (the API refuses a bad token before storing anything, then subscribes the
 * account to the app). Tokens are write-only: leave the field empty to keep
 * the saved one.
 */

type Channels = HotelConfig["channels"];
type SettingsPatch = Partial<Omit<Channels, "webhooks">>;

const META_ID = /^\d{5,25}$/;

export function ChannelsTab({ slug, config }: { slug: string; config: HotelConfig }) {
  const secret = (key: SecretKey) => config.secrets.find((entry) => entry.key === key);
  const remountKey = (...values: unknown[]) => JSON.stringify(values);
  return (
    <div className="space-y-6">
      {!config.encryptionConfigured ? (
        <div className="overflow-hidden rounded-2xl border border-rose-200">
          <EncryptionWarning />
        </div>
      ) : null}
      <MetaAppPanel slug={slug} />
      <WhatsAppCard
        key={remountKey(config.channels.whatsappEnabled, config.channels.whatsappPhoneNumberId, config.channels.whatsappDisplayName, secret("whatsapp.token")?.configured, secret("whatsapp.businessAccountId")?.preview)}
        slug={slug}
        config={config}
      />
      <InstagramCard
        key={remountKey(config.channels.instagramEnabled, config.channels.instagramAccountId, config.channels.instagramUsername, secret("instagram.token")?.configured)}
        slug={slug}
        config={config}
      />
    </div>
  );
}

// ── WhatsApp ──────────────────────────────────────────────────────────────

function WhatsAppCard({ slug, config }: { slug: string; config: HotelConfig }) {
  const words = useBusinessWords();
  const channels = config.channels;
  const hasToken = isConfigured(config, "whatsapp.token");
  const initial = {
    enabled: channels.whatsappEnabled,
    phoneNumberId: channels.whatsappPhoneNumberId ?? "",
    businessAccountId: config.secrets.find((s) => s.key === "whatsapp.businessAccountId")?.preview ?? "",
    displayName: channels.whatsappDisplayName ?? "",
    token: "",
  };
  const [draft, setDraft] = useState(initial);
  const set = (patch: Partial<typeof draft>) => setDraft({ ...draft, ...patch });
  const save = useSave(slug, "whatsapp", "WhatsApp");

  const credentialsChanged =
    Boolean(draft.token.trim()) ||
    draft.phoneNumberId.trim() !== initial.phoneNumberId ||
    draft.businessAccountId.trim() !== initial.businessAccountId;
  const settings = changed(
    {
      whatsappEnabled: [draft.enabled, initial.enabled],
      whatsappDisplayName: [draft.displayName.trim() || null, initial.displayName || null],
    },
  );

  async function submit(): Promise<boolean> {
    const phoneNumberId = draft.phoneNumberId.trim();
    const businessAccountId = draft.businessAccountId.trim();
    if (credentialsChanged) {
      if (!META_ID.test(phoneNumberId)) return invalid("Enter the phone number id (digits only).");
      if (businessAccountId && !META_ID.test(businessAccountId)) return invalid("The business account id is digits only.");
      if (!draft.token.trim() && !hasToken) return invalid("Paste the access token.");
    }
    return save.run({
      connect: credentialsChanged
        ? { phoneNumberId, businessAccountId: businessAccountId || null, token: draft.token.trim() || null }
        : null,
      settings,
    });
  }

  return (
    <ChannelCard
      slug={slug}
      channel="whatsapp"
      name="WhatsApp"
      logo={<WhatsAppLogo className="size-6" />}
      description={`WhatsApp Cloud API: ${words.customers} chat with the ${words.one}'s number.`}
      connected={channels.whatsappEnabled && hasToken && Boolean(channels.whatsappPhoneNumberId)}
      hasCredentials={hasToken}
      enabled={draft.enabled}
      onEnabled={(enabled) => set({ enabled })}
      steps="Token: Meta Business Suite → System users → Generate token (whatsapp_business_messaging, whatsapp_business_management). Both ids: Meta app → WhatsApp → API setup, under the From number."
      webhook={channels.webhooks.whatsapp}
      dirty={credentialsChanged || Object.keys(settings).length > 0}
      saving={save.pending}
      verifying={credentialsChanged}
      onSave={submit}
      onReset={() => setDraft(initial)}
      tokenKey="whatsapp.token"
      hasToken={hasToken}
    >
      <Field label="Phone number id" hint="Meta app → WhatsApp → API setup → Phone number ID. Not the phone number itself.">
        <MaskedInput mono numeric value={draft.phoneNumberId} onChange={(phoneNumberId) => set({ phoneNumberId })} />
      </Field>
      <Field label="WhatsApp business account id" hint="On the same page: WhatsApp Business Account ID. Needed to receive messages.">
        <MaskedInput mono numeric value={draft.businessAccountId} onChange={(businessAccountId) => set({ businessAccountId })} />
      </Field>
      <Field label="Display name" hint="Shown in the inbox. Filled from Meta when empty.">
        <input className="field" value={draft.displayName} onChange={(e) => set({ displayName: e.target.value })} />
      </Field>
      <TokenField slug={slug} tokenKey="whatsapp.token" value={draft.token} hasToken={hasToken} onChange={(token) => set({ token })} />
    </ChannelCard>
  );
}

// ── Instagram ─────────────────────────────────────────────────────────────

function InstagramCard({ slug, config }: { slug: string; config: HotelConfig }) {
  const words = useBusinessWords();
  const channels = config.channels;
  const hasToken = isConfigured(config, "instagram.token");
  const initial = {
    enabled: channels.instagramEnabled,
    accountId: channels.instagramAccountId ?? "",
    username: channels.instagramUsername ?? "",
    token: "",
  };
  const [draft, setDraft] = useState(initial);
  const [choices, setChoices] = useState<ChannelConnection["choices"]>(undefined);
  const set = (patch: Partial<typeof draft>) => setDraft({ ...draft, ...patch });
  const save = useSave(slug, "instagram", "Instagram", setChoices);

  // A saved token without an account id (a settings save dropped it, or the
  // token was stored before an account was picked) still needs one connect
  // pass: the API finds the account from the saved token.
  const needsAccount = hasToken && !channels.instagramAccountId;
  const credentialsChanged =
    needsAccount || Boolean(draft.token.trim()) || draft.accountId.trim() !== initial.accountId;
  const settings = changed({
    instagramEnabled: [draft.enabled, initial.enabled],
    instagramUsername: [draft.username.trim().replace(/^@/, "") || null, initial.username || null],
  });

  async function submit(): Promise<boolean> {
    const accountId = draft.accountId.trim();
    if (credentialsChanged) {
      if (accountId && !META_ID.test(accountId)) return invalid("The account id is digits only.");
      if (!draft.token.trim() && !hasToken) return invalid("Paste the access token.");
    }
    return save.run({
      connect: credentialsChanged ? { token: draft.token.trim() || null, accountId: accountId || null } : null,
      settings,
    });
  }

  return (
    <ChannelCard
      slug={slug}
      channel="instagram"
      name="Instagram"
      logo={<InstagramLogo className="size-6" />}
      description={`Instagram Direct messages to the ${words.one}'s professional account.`}
      connected={channels.instagramEnabled && hasToken && Boolean(channels.instagramAccountId)}
      hasCredentials={hasToken}
      enabled={draft.enabled}
      onEnabled={(enabled) => set({ enabled })}
      steps={`Token: Meta app → Instagram → API setup with Instagram business login → Generate access token for the ${words.one}'s account. The account is found from the token.`}
      webhook={channels.webhooks.instagram}
      dirty={credentialsChanged || Object.keys(settings).length > 0}
      saving={save.pending}
      verifying={credentialsChanged}
      onSave={submit}
      onReset={() => {
        setDraft(initial);
        setChoices(undefined);
      }}
      tokenKey="instagram.token"
      hasToken={hasToken}
    >
      <Field label="Account id" hint="Filled from the token. Change it only to pick another account the token covers.">
        <MaskedInput mono numeric value={draft.accountId} onChange={(accountId) => set({ accountId })} />
      </Field>
      <Field label="Username" hint="Without the @. Filled from Meta.">
        <input className="field" value={draft.username} onChange={(e) => set({ username: e.target.value })} />
      </Field>
      <TokenField slug={slug} tokenKey="instagram.token" value={draft.token} hasToken={hasToken} onChange={(token) => set({ token })} className="sm:col-span-2" />
      {choices?.length ? (
        <fieldset className="space-y-2 sm:col-span-2">
          <legend className="text-sm font-medium text-slate-700">The token covers several accounts. Which one is this {words.one}?</legend>
          {choices.map((choice) => (
            <label key={choice.id} className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="radio"
                name="ig-account"
                className="accent-indigo-600"
                checked={draft.accountId === choice.id}
                onChange={() => set({ accountId: choice.id })}
              />
              @{choice.username ?? "?"} <span className="font-mono text-xs text-slate-400">{choice.id}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
    </ChannelCard>
  );
}

// ── Shared card ───────────────────────────────────────────────────────────

function ChannelCard({
  slug,
  channel,
  name,
  logo,
  description,
  connected,
  hasCredentials,
  enabled,
  onEnabled,
  steps,
  webhook,
  dirty,
  saving,
  verifying,
  onSave,
  onReset,
  tokenKey,
  hasToken,
  extra,
  children,
}: {
  slug: string;
  channel: MetaChannel;
  name: string;
  logo: ReactNode;
  description: string;
  connected: boolean;
  /** A token is saved, so the checklist can say what works and what is missing. */
  hasCredentials: boolean;
  enabled: boolean;
  onEnabled: (value: boolean) => void;
  steps: string;
  webhook: string;
  dirty: boolean;
  saving: boolean;
  verifying: boolean;
  onSave: () => Promise<boolean>;
  onReset: () => void;
  tokenKey: SecretKey;
  hasToken: boolean;
  extra?: ReactNode;
  children: ReactNode;
}) {
  const words = useBusinessWords();
  const status = useChannelConnection(slug, channel, hasCredentials);
  const { webhook: register } = useMetaConnect(slug, channel);
  // The server builds this business's URL (tunnel locally, server URL in production,
  // plus the slug). Meta may still have another one saved for the app.
  const webhookCheck = status.data?.checks.find((check) => check.key === "webhook");
  const metaWebhook = webhookCheck?.value ?? null;
  const [webhookDraft, setWebhookDraft] = useState<string | null>(null);
  const webhookValue = webhookDraft ?? webhook;
  const webhookChanged = webhookDraft !== null && webhookDraft.trim() !== webhook;
  const metaElsewhere = metaWebhook !== null && metaWebhook !== webhook;
  // Meta has no app webhook yet (or it is inactive / missing fields): saving
  // the URL shown registers this server's URL without having to edit the field.
  const webhookNeedsRegister = webhookCheck !== undefined && webhookCheck.status !== "ok";
  // Which events Meta sends. Ticked from what Meta has saved, else the defaults.
  const { hotel } = useHotel();
  const shop = industryOf(hotel) === "retail";
  const savedFields = webhookCheck?.fields ?? null;
  // Every event Meta offers, plus any saved there that this list does not know.
  const eventChoices = [
    ...WEBHOOK_EVENTS[channel],
    ...(savedFields ?? [])
      .filter((field) => !WEBHOOK_EVENTS[channel].some((event) => event.field === field))
      .map((field) => ({ field, label: field, hint: "Turned on in Meta's dashboard." }) as WebhookEvent),
  ];
  const usedHere = (event: WebhookEvent) => event.used === true || (event.used === "shop" && shop);
  const defaults = eventChoices.filter(usedHere).map((event) => event.field);
  const [fieldsDraft, setFieldsDraft] = useState<WebhookField[] | null>(null);
  const ticked = fieldsDraft ?? (savedFields?.length ? (savedFields as WebhookField[]) : defaults);
  const fieldsChanged =
    fieldsDraft !== null && [...fieldsDraft].sort().join() !== [...(savedFields ?? [])].sort().join();
  const saveWebhook = webhookChanged || webhookNeedsRegister || fieldsChanged || metaElsewhere;
  const anyDirty = dirty || saveWebhook;
  const busy = saving || register.isPending;

  async function saveAll() {
    if (dirty && !(await onSave())) return;
    if (!saveWebhook) return;
    try {
      // Without an edit, register this server's own URL (the URL Meta has may be stale).
      const check = await register.mutateAsync({
        callbackUrl: webhookDraft !== null ? webhookDraft.trim() : webhook,
        fields: ticked,
      });
      setWebhookDraft(null);
      setFieldsDraft(null);
      toast[check.status === "ok" ? "success" : "warning"](`Webhook: ${check.detail}`);
    } catch (error) {
      toast.error((error as Error).message);
    }
  }

  return (
    <Panel>
      <div className="flex items-center gap-4 border-b border-slate-100 p-5">
        <span className="grid size-11 place-items-center rounded-xl bg-slate-50 ring-1 ring-slate-100">{logo}</span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
            {name}
            {connected ? (
              <Pill tone="emerald">
                <span className="size-1.5 rounded-full bg-emerald-500" /> Connected
              </Pill>
            ) : (
              <Pill>Not connected</Pill>
            )}
          </p>
          <p className="text-xs text-slate-500">{description}</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {anyDirty ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                onReset();
                setWebhookDraft(null);
                setFieldsDraft(null);
              }}
            >
              Discard
            </Button>
          ) : null}
          {hasCredentials ? (
            <Button size="sm" variant="outline" onClick={() => void status.refetch()} disabled={status.isFetching}>
              <RefreshCw className={cn("size-3.5", status.isFetching && "animate-spin")} />
              Check with Meta
            </Button>
          ) : null}
          <Button size="sm" onClick={() => void saveAll()} disabled={!anyDirty || busy}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : verifying || webhookChanged ? <Link2 className="size-3.5" /> : null}
            {verifying || saveWebhook ? "Verify & save" : "Save"}
          </Button>
        </div>
      </div>

      <ToggleRow
        title={`Enable ${name}`}
        description={`Answer ${words.customers} on this channel.`}
        checked={enabled}
        onChange={onEnabled}
      />

      <div className="space-y-4 border-t border-slate-100 p-5">
        <p className="text-xs leading-relaxed text-slate-500">{steps}</p>
        <div className="grid gap-4 sm:grid-cols-2">{children}</div>
        {hasToken ? <RemoveToken slug={slug} tokenKey={tokenKey} name={name} /> : null}
      </div>

      {extra}

      <ConnectionStatus hasCredentials={hasCredentials} status={status} />

      <div className="border-t border-slate-100 p-5">
        <Field
          label="Webhook URL"
          hint={`Made for this ${words.one} by the server: the ngrok tunnel when run locally, the server's address when deployed, ending in its slug. Meta keeps one webhook per app, shared by every ${words.one} on it; messages still reach the right one. Saving checks the URL answers, then registers it with Meta.`}
        >
          <input
            className="field font-mono text-xs"
            type="url"
            spellCheck={false}
            value={webhookValue}
            onChange={(event) => setWebhookDraft(event.target.value)}
          />
        </Field>
        {metaElsewhere ? (
          <p className="mt-2 text-xs text-amber-700">
            Meta currently delivers to <span className="font-mono break-all">{metaWebhook}</span>. Press Verify &amp; save
            to switch it to the address above.
          </p>
        ) : null}
        <fieldset className="mt-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <legend className="text-xs font-medium text-slate-700">Events Meta sends</legend>
              <p className="mt-0.5 text-xs text-slate-500">
                Saved with the webhook, for every {words.one} on this Meta app. Press Verify &amp; save after a change.
                If Meta refuses an event (a missing permission), only the ones the assistant needs are saved.
              </p>
            </div>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy || eventChoices.every((event) => ticked.includes(event.field))}
              onClick={() => setFieldsDraft(eventChoices.map((event) => event.field))}
            >
              Tick all
            </Button>
          </div>
          {[
            { title: "Used by the assistant", events: eventChoices.filter(usedHere), folded: false },
            {
              title: "Other events (delivered to the webhook, not answered)",
              events: eventChoices.filter((event) => !usedHere(event)),
              folded: true,
            },
          ].map((group) => (
            <details key={group.title} className="mt-3" open={!group.folded || undefined}>
              <summary
                className={cn(
                  "text-[11px] font-medium uppercase tracking-wide text-slate-400",
                  group.folded ? "cursor-pointer select-none hover:text-slate-600" : "pointer-events-none list-none",
                )}
              >
                {group.title}
                {group.folded
                  ? ` · ${group.events.filter((event) => ticked.includes(event.field)).length} of ${group.events.length} on`
                  : null}
              </summary>
              <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                {group.events.map((event) => {
                  const on = event.field === "messages" || ticked.includes(event.field);
                  return (
                    <label key={event.field} className="flex items-start gap-2.5 text-sm">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 accent-indigo-600"
                        checked={on}
                        disabled={event.field === "messages" || busy}
                        onChange={() =>
                          setFieldsDraft(
                            on ? ticked.filter((field) => field !== event.field) : [...ticked, event.field],
                          )
                        }
                      />
                      <span>
                        <span className="font-medium text-slate-800">{event.label}</span>{" "}
                        <code className="text-[11px] text-slate-400">{event.field}</code>
                        <span className="block text-xs text-slate-500">{event.hint}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </details>
          ))}
        </fieldset>
      </div>
    </Panel>
  );
}

type WebhookEvent = {
  field: WebhookField;
  label: string;
  hint: string;
  /** The assistant acts on it: always, or for shops only. */
  used?: true | "shop";
};

/** Every event Meta offers for each app webhook, as its App Dashboard lists them. */
const WEBHOOK_EVENTS: Record<MetaChannel, WebhookEvent[]> = {
  whatsapp: [
    { field: "messages", label: "Messages", hint: "Chats and delivery receipts. Always on: without them nothing reaches the assistant.", used: true },
    { field: "calls", label: "Calls", hint: "WhatsApp voice calls to the number." },
    { field: "message_echoes", label: "Message echoes", hint: "Copies of messages the business sends from another app." },
    { field: "smb_message_echoes", label: "Business app echoes", hint: "Messages sent from the WhatsApp Business app on a shared number." },
    { field: "messaging_handovers", label: "Handovers", hint: "A chat passed between apps sharing the number." },
    { field: "standby", label: "Standby", hint: "Messages while another app owns the chat." },
    { field: "flows", label: "Flows", hint: "WhatsApp Flows status and health." },
    { field: "user_preferences", label: "Customer preferences", hint: "A customer stopping or resuming marketing messages." },
    { field: "tracking_events", label: "Tracking events", hint: "Clicks on links in sent messages." },
    { field: "automatic_events", label: "Automatic events", hint: "Purchases and leads Meta detects in chats from Click to WhatsApp ads." },
    { field: "payment_events", label: "Payment events", hint: "Payments made through WhatsApp Pay." },
    { field: "payment_configuration_update", label: "Payment setup", hint: "Changes to the payment configuration." },
    { field: "message_template_status_update", label: "Template status", hint: "A message template approved, rejected or paused." },
    { field: "message_template_quality_update", label: "Template quality", hint: "A template's quality rating changing." },
    { field: "message_template_components_update", label: "Template edits", hint: "A template's text, buttons or media changing." },
    { field: "message_template_optimization_spec_update", label: "Template optimisation", hint: "Meta's optimisation settings for a template." },
    { field: "template_category_update", label: "Template category", hint: "Meta moving a template to another category." },
    { field: "template_correct_category_detection", label: "Template category check", hint: "Meta detecting a template's correct category." },
    { field: "account_alerts", label: "Account alerts", hint: "Messaging limit, business profile and official account changes." },
    { field: "account_update", label: "Account update", hint: "Changes to the WhatsApp Business Account, such as bans or verification." },
    { field: "account_review_update", label: "Account review", hint: "The result of Meta's review of the account." },
    { field: "account_settings_update", label: "Account settings", hint: "Changes to the account's settings." },
    { field: "business_capability_update", label: "Business limits", hint: "Changes to messaging and phone number limits." },
    { field: "business_status_update", label: "Business status", hint: "Changes to the business's status with Meta." },
    { field: "business_username_updates", label: "Business username", hint: "Changes to the business's WhatsApp username." },
    { field: "phone_number_name_update", label: "Display name", hint: "The number's display name approved or rejected." },
    { field: "phone_number_quality_update", label: "Number quality", hint: "Changes to the number's quality rating and throughput." },
    { field: "security", label: "Security", hint: "Changes to the number's security settings, such as two-step verification." },
    { field: "group_lifecycle_update", label: "Groups created", hint: "Groups created or deleted." },
    { field: "group_participants_update", label: "Group members", hint: "People joining or leaving a group." },
    { field: "group_settings_update", label: "Group settings", hint: "A group's name, picture or settings changing." },
    { field: "group_status_update", label: "Group status", hint: "A group suspended or restored." },
    { field: "history", label: "Chat history", hint: "Past chats synced when a WhatsApp Business app number is onboarded." },
    { field: "smb_app_state_sync", label: "Contact sync", hint: "Contacts synced from an onboarded WhatsApp Business app." },
    { field: "partner_solutions", label: "Partner solutions", hint: "Changes to a Multi-Partner Solution." },
  ],
  instagram: [
    { field: "messages", label: "Messages", hint: "Direct messages. Always on: without them nothing reaches the assistant.", used: true },
    {
      field: "messaging_postbacks",
      label: "Button taps",
      hint: "Taps on the buttons under product and room cards (Order, Sizes, Book now). Without it, those taps do nothing.",
      used: true,
    },
    { field: "comments", label: "Comments", hint: "Comments on your posts, answered by DM. Needs instagram_manage_comments.", used: "shop" },
    { field: "message_reactions", label: "Reactions", hint: "A customer reacting to a message with an emoji." },
    { field: "message_edit", label: "Edits", hint: "A customer editing a message they sent." },
    { field: "messaging_seen", label: "Seen receipts", hint: "When a customer has read a message." },
    { field: "messaging_referral", label: "Referrals", hint: "A customer arriving from an ad or an ig.me link." },
    { field: "messaging_handover", label: "Handovers", hint: "A chat passed between apps on the account." },
    { field: "standby", label: "Standby", hint: "Messages while another app owns the chat." },
    { field: "mentions", label: "Mentions", hint: "The account mentioned in a caption or a comment. Needs instagram_manage_comments." },
    { field: "live_comments", label: "Live comments", hint: "Comments during an Instagram Live. Needs instagram_manage_comments." },
    { field: "story_insights", label: "Story insights", hint: "Story metrics after a story expires. Needs instagram_manage_insights." },
  ],
};

function ConnectionStatus({
  hasCredentials,
  status,
}: {
  hasCredentials: boolean;
  status: ReturnType<typeof useChannelConnection>;
}) {
  if (!hasCredentials) return null;
  const connection = status.data;
  return (
    <div className="border-t border-slate-100">
      {status.isLoading ? (
        <p className="flex items-center gap-2 px-5 py-4 text-xs text-slate-500">
          <Loader2 className="size-3.5 animate-spin" /> Checking with Meta…
        </p>
      ) : status.error ? (
        <p className="px-5 py-4 text-xs text-rose-700">{status.error.message}</p>
      ) : connection ? (
        <>
          {connection.account ? (
            <p className="px-5 pt-4 text-sm text-slate-700">
              <span className="font-medium">{connection.account.name ?? connection.account.id}</span>
              {connection.account.detail ? <span className="text-slate-500"> · {connection.account.detail}</span> : null}
            </p>
          ) : null}
          <ul className="divide-y divide-slate-100">
            {connection.checks.map((check) => (
              <CheckRow key={check.key} check={check} />
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

/** Text input with an eye toggle; values start hidden. */
function MaskedInput({
  value,
  onChange,
  mono,
  numeric,
  className,
  placeholder,
  revealedLabel,
  onRevealRequest,
  shown: forcedShown,
  onHide,
}: {
  value: string;
  onChange: (value: string) => void;
  mono?: boolean;
  numeric?: boolean;
  className?: string;
  placeholder?: string;
  /** Extra text after the eye, e.g. the reveal countdown. */
  revealedLabel?: ReactNode;
  /** When set, the eye asks for this instead of toggling locally (saved secrets). */
  onRevealRequest?: () => void;
  shown?: boolean;
  onHide?: () => void;
}) {
  const [localShown, setLocalShown] = useState(false);
  const shown = forcedShown ?? localShown;
  function toggle() {
    if (shown) {
      setLocalShown(false);
      onHide?.();
    } else if (onRevealRequest) {
      onRevealRequest();
    } else {
      setLocalShown(true);
    }
  }
  return (
    <div className={cn("relative", className)}>
      <input
        className={cn("field pr-10", mono && "font-mono text-xs", revealedLabel ? "pr-20" : null)}
        type={shown ? "text" : "password"}
        inputMode={numeric ? "numeric" : undefined}
        autoComplete="off"
        data-1p-ignore
        data-lpignore="true"
        spellCheck={false}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      <span className="absolute inset-y-0 right-1.5 flex items-center gap-1">
        {revealedLabel}
        <button
          type="button"
          className="grid size-7 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label={shown ? "Hide value" : "Show value"}
          title={shown ? "Hide" : "Show"}
          onClick={toggle}
        >
          {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </span>
    </div>
  );
}

/**
 * Write-only token field. With nothing typed, the eye reveals the saved token
 * (asks for your password, shows it for 30 s, logged); otherwise it shows
 * what you typed. Editing the revealed value replaces the token on save.
 */
function TokenField({
  slug,
  tokenKey,
  value,
  hasToken,
  onChange,
  className,
}: {
  slug: string;
  tokenKey: SecretKey;
  value: string;
  hasToken: boolean;
  onChange: (value: string) => void;
  className?: string;
}) {
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!revealed) return;
    const timer = setTimeout(() => {
      if (secondsLeft <= 1) setRevealed(null);
      setSecondsLeft(secondsLeft - 1);
    }, 1_000);
    return () => clearTimeout(timer);
  }, [revealed, secondsLeft]);

  const showingSaved = !value && revealed !== null;
  return (
    <Field
      label="Access token"
      className={className}
      hint={hasToken ? "Saved and encrypted. Leave empty to keep it, or paste a new one to replace it. The eye reveals the saved token (needs your password, logged)." : "Encrypted at rest."}
    >
      <MaskedInput
        mono
        value={showingSaved ? revealed : value}
        onChange={(next) => {
          // Editing a revealed token turns it into a replacement.
          onChange(next === revealed ? "" : next);
        }}
        placeholder={hasToken ? "•••••••• (saved)" : "EAAG…"}
        shown={showingSaved ? true : undefined}
        onRevealRequest={!value && hasToken ? () => setAsking(true) : undefined}
        onHide={() => setRevealed(null)}
        revealedLabel={
          showingSaved ? (
            <>
              <button
                type="button"
                className="grid size-7 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Copy token"
                title="Copy"
                onClick={() => void navigator.clipboard.writeText(revealed).then(() => toast.success("Copied"))}
              >
                <Copy className="size-4" />
              </button>
              <span className="w-6 text-right text-[11px] tabular-nums text-slate-400">{secondsLeft}s</span>
            </>
          ) : null
        }
      />
      <RevealDialog
        open={asking}
        label="access token"
        onClose={() => setAsking(false)}
        onReveal={async (password) => {
          const token = await revealSecret(slug, tokenKey, password);
          setRevealed(token);
          setSecondsLeft(REVEAL_SECONDS);
          void client.invalidateQueries({ queryKey: ["admin", "hotel", slug, "activity"] });
        }}
      />
    </Field>
  );
}

function RemoveToken({ slug, tokenKey, name }: { slug: string; tokenKey: SecretKey; name: string }) {
  const words = useBusinessWords();
  const { clearSecret } = useConfigActions(slug);
  const [confirm, setConfirm] = useState(false);
  if (!confirm) {
    return (
      <button type="button" className="text-xs font-medium text-rose-600 hover:underline" onClick={() => setConfirm(true)}>
        Remove saved token
      </button>
    );
  }
  return (
    <p className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
      {name} stops answering {words.customers} until a new token is saved.
      <Button
        size="sm"
        variant="destructive"
        disabled={clearSecret.isPending}
        onClick={() =>
          clearSecret.mutate(tokenKey, {
            onSuccess: () => toast(`${name} token removed`),
            onError: (error) => toast.error(error.message),
          })
        }
      >
        Remove token
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
        Cancel
      </Button>
    </p>
  );
}

const ICONS = {
  ok: <CheckCircle2 className="size-4 text-emerald-600" />,
  warn: <TriangleAlert className="size-4 text-amber-500" />,
  fail: <XCircle className="size-4 text-rose-600" />,
  skip: <CircleMinus className="size-4 text-slate-400" />,
} as const;

function CheckRow({ check }: { check: ConnectionCheck }) {
  return (
    <li className="flex items-start gap-3 px-5 py-3">
      <span className="mt-0.5 shrink-0">{ICONS[check.status]}</span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-800">{check.label}</p>
        <p className="break-words text-xs text-slate-500">{check.detail}</p>
      </div>
    </li>
  );
}

// ── helpers ───────────────────────────────────────────────────────────────

function invalid(message: string): false {
  toast.error(message);
  return false;
}

function isConfigured(config: HotelConfig, key: SecretKey): boolean {
  return config.secrets.some((secret) => secret.key === key && secret.configured);
}

/** Only the settings the admin actually changed, so Meta-filled values are not overwritten. */
function changed(fields: Record<string, [unknown, unknown]>): SettingsPatch {
  return Object.fromEntries(
    Object.entries(fields)
      .filter(([, [now, before]]) => now !== before)
      .map(([key, [now]]) => [key, now]),
  ) as SettingsPatch;
}

/** Verify-and-connect first (when credentials changed), then the plain settings. */
function useSave(
  slug: string,
  channel: MetaChannel,
  name: string,
  onChoices?: (choices: ChannelConnection["choices"]) => void,
) {
  const words = useBusinessWords();
  const { connect } = useMetaConnect(slug, channel);
  const { channels } = useConfigActions(slug);
  return {
    pending: connect.isPending || channels.isPending,
    async run({ connect: input, settings }: { connect: Record<string, string | null> | null; settings: SettingsPatch }): Promise<boolean> {
      try {
        let connection: ChannelConnection | null = null;
        if (input) {
          connection = await connect.mutateAsync(input);
          if (connection.choices) {
            onChoices?.(connection.choices);
            toast.info(`Pick the ${words.one}'s account, then save again.`);
            return false;
          }
        }
        if (Object.keys(settings).length) await channels.mutateAsync(settings);
        if (connection && !connection.ok) toast.warning(`${name} saved, but some checks need attention`);
        else if (connection || Object.keys(settings).length) toast.success(connection ? `${name} connected` : `${name} saved`);
        return true;
      } catch (error) {
        toast.error((error as Error).message);
        return false;
      }
    },
  };
}
