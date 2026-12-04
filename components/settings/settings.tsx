"use client";

import {
  Bot,
  Building2,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Loader2,
  Plug,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { InstagramLogo, WhatsAppLogo } from "@/components/brand/channel-logos";
import { canManage, PageBody, PageHeader, Panel, Pill } from "@/components/shell/page";
import { useHotel } from "@/components/shell/hotel-context";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ApiError } from "@/lib/api";
import { initials, shortTime } from "@/lib/format";
import {
  useChannels,
  useHotelSettings,
  useMemberActions,
  useMembers,
  useSaveSettings,
  type HotelSettings,
} from "@/lib/workspace";
import { cn } from "@/lib/utils";

type Tab = "profile" | "assistant" | "channels" | "team" | "widget";
const TABS: Array<{ key: Tab; label: string; icon: LucideIcon }> = [
  { key: "profile", label: "Hotel profile", icon: Building2 },
  { key: "assistant", label: "Assistant", icon: Bot },
  { key: "channels", label: "Channels", icon: Plug },
  { key: "team", label: "Team", icon: Users },
  { key: "widget", label: "Website widget", icon: Code2 },
];

export function Settings() {
  const { hotel } = useHotel();
  const [tab, setTab] = useState<Tab>(() => {
    const requested = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("tab");
    return TABS.some((option) => option.key === requested) ? (requested as Tab) : "profile";
  });
  const { data: settings, isPending } = useHotelSettings(hotel.slug);
  const editable = canManage(hotel.role);

  return (
    <PageBody>
      <PageHeader title="Settings" description={`Manage ${hotel.name}, its assistant, channels and team.`} />

      {!editable ? (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <ShieldAlert className="size-4 shrink-0" />
          Only hotel owners can change settings. You can view them.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {TABS.map((option) => {
            const Icon = option.icon;
            return (
              <button
                key={option.key}
                onClick={() => setTab(option.key)}
                className={cn(
                  "flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition",
                  tab === option.key
                    ? "bg-white text-indigo-700 shadow-soft ring-1 ring-slate-200/70"
                    : "text-slate-600 hover:bg-white/60 hover:text-slate-900",
                )}
              >
                <Icon className="size-4" />
                {option.label}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0">
          {isPending || !settings ? (
            <Skeleton className="h-96 rounded-2xl" />
          ) : tab === "profile" ? (
            <ProfileForm key={settings.id} settings={settings} editable={editable} />
          ) : tab === "assistant" ? (
            <AssistantForm key={settings.id} settings={settings} editable={editable} />
          ) : tab === "channels" ? (
            <Channels slug={hotel.slug} />
          ) : tab === "team" ? (
            <Team slug={hotel.slug} editable={editable} />
          ) : (
            <Widget settings={settings} />
          )}
        </div>
      </div>
    </PageBody>
  );
}

function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

function SaveBar({ dirty, saving, onSave }: { dirty: boolean; saving: boolean; onSave: () => void }) {
  return (
    <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
      <span className="text-xs text-slate-500">{dirty ? "Unsaved changes" : "All changes saved"}</span>
      <Button disabled={!dirty || saving} onClick={onSave}>
        {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
        Save changes
      </Button>
    </div>
  );
}

function ProfileForm({ settings, editable }: { settings: HotelSettings; editable: boolean }) {
  const save = useSaveSettings(settings.slug);
  const initial = {
    name: settings.name,
    timezone: settings.timezone,
    line1: settings.address?.line1 ?? "",
    city: settings.address?.city ?? "",
    state: settings.address?.state ?? "",
    pincode: settings.address?.pincode ?? "",
    mapsUrl: settings.address?.mapsUrl ?? "",
    phone: settings.contact?.phone ?? "",
    whatsapp: settings.contact?.whatsapp ?? "",
    email: settings.contact?.email ?? "",
    website: settings.contact?.website ?? "",
  };
  const [form, setForm] = useState(initial);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  function submit() {
    save.mutate(
      {
        name: form.name,
        timezone: form.timezone,
        address: { line1: form.line1, city: form.city, state: form.state, pincode: form.pincode, mapsUrl: form.mapsUrl },
        contact: { phone: form.phone, whatsapp: form.whatsapp, email: form.email, website: form.website },
      },
      { onSuccess: () => toast.success("Profile saved"), onError: (error) => toast.error(error.message) },
    );
  }

  return (
    <div className="space-y-6">
      <Panel title="Hotel details" description="Shown to guests and used by the assistant.">
        <fieldset disabled={!editable} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Hotel name">
            <input className="field" value={form.name} onChange={set("name")} />
          </Field>
          <Field label="Time zone" hint="Used for hours and 'today'.">
            <input className="field" value={form.timezone} onChange={set("timezone")} />
          </Field>
          <Field label="Street address" className="sm:col-span-2">
            <input className="field" value={form.line1} onChange={set("line1")} />
          </Field>
          <Field label="City">
            <input className="field" value={form.city} onChange={set("city")} />
          </Field>
          <Field label="State">
            <input className="field" value={form.state} onChange={set("state")} />
          </Field>
          <Field label="PIN code">
            <input className="field" value={form.pincode} onChange={set("pincode")} />
          </Field>
          <Field label="Google Maps link">
            <input className="field" value={form.mapsUrl} onChange={set("mapsUrl")} placeholder="https://maps.app.goo.gl/…" />
          </Field>
        </fieldset>
      </Panel>
      <Panel title="Contact" description="The assistant shares these when a guest needs to reach you directly.">
        <fieldset disabled={!editable} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Phone">
            <input className="field" value={form.phone} onChange={set("phone")} />
          </Field>
          <Field label="WhatsApp">
            <input className="field" value={form.whatsapp} onChange={set("whatsapp")} />
          </Field>
          <Field label="Email">
            <input className="field" type="email" value={form.email} onChange={set("email")} />
          </Field>
          <Field label="Website">
            <input className="field" value={form.website} onChange={set("website")} placeholder="https://" />
          </Field>
        </fieldset>
        {editable ? <SaveBar dirty={dirty} saving={save.isPending} onSave={submit} /> : null}
      </Panel>
    </div>
  );
}

function AssistantForm({ settings, editable }: { settings: HotelSettings; editable: boolean }) {
  const save = useSaveSettings(settings.slug);
  const initial = {
    agentName: settings.persona.agentName,
    tone: settings.persona.tone,
    greeting: settings.persona.greeting ?? "",
    signOff: settings.persona.signOff ?? "",
    defaultLocale: settings.persona.defaultLocale,
    useEmoji: settings.persona.useEmoji,
    showPrices: settings.provider.showPrices,
  };
  const [form, setForm] = useState(initial);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  function submit() {
    const { showPrices, ...persona } = form;
    save.mutate(
      { persona, showPrices },
      { onSuccess: () => toast.success("Assistant updated"), onError: (error) => toast.error(error.message) },
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <Panel title="Personality" description="How your assistant introduces itself and sounds to guests.">
        <fieldset disabled={!editable} className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Assistant name">
              <input
                className="field"
                value={form.agentName}
                onChange={(event) => setForm({ ...form, agentName: event.target.value })}
              />
            </Field>
            <Field label="Default language">
              <select
                className="field"
                value={form.defaultLocale}
                onChange={(event) => setForm({ ...form, defaultLocale: event.target.value })}
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="hinglish">Hinglish</option>
              </select>
            </Field>
          </div>
          <Field label="Tone of voice" hint="A few words, e.g. “warm, concise and helpful”.">
            <input className="field" value={form.tone} onChange={(event) => setForm({ ...form, tone: event.target.value })} />
          </Field>
          <Field label="Greeting" hint="The first line a new guest sees.">
            <textarea
              className="field"
              rows={2}
              value={form.greeting}
              onChange={(event) => setForm({ ...form, greeting: event.target.value })}
              placeholder="Namaste! Welcome to …"
            />
          </Field>
          <Field label="Sign-off">
            <input
              className="field"
              value={form.signOff}
              onChange={(event) => setForm({ ...form, signOff: event.target.value })}
              placeholder="— Team Front Desk"
            />
          </Field>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            <ToggleRow
              title="Use emoji"
              description="A light touch of emoji in replies."
              checked={form.useEmoji}
              onChange={(useEmoji) => setForm({ ...form, useEmoji })}
              disabled={!editable}
            />
            <ToggleRow
              title="Share room prices"
              description="Let the assistant quote rates from your knowledge base."
              checked={form.showPrices}
              onChange={(showPrices) => setForm({ ...form, showPrices })}
              disabled={!editable}
            />
          </div>
        </fieldset>
        {editable ? <SaveBar dirty={dirty} saving={save.isPending} onSave={submit} /> : null}
      </Panel>

      <div className="h-fit rounded-2xl bg-night p-5 text-white shadow-lift">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-200/60">Preview</p>
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-full bg-brand text-xs font-bold">
              {initials(form.agentName || "M")}
            </span>
            <div>
              <p className="text-sm font-medium">{form.agentName || "Assistant"}</p>
              <p className="text-[11px] text-teal-300">● Online</p>
            </div>
          </div>
          <div className="max-w-[90%] rounded-2xl rounded-tl-md bg-white/10 px-3.5 py-2.5 text-sm leading-relaxed">
            {form.greeting || `Hi! I'm ${form.agentName || "your assistant"}. How can I help with your stay?`}
            {form.useEmoji ? " 😊" : ""}
          </div>
          <div className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-tr-md bg-brand px-3.5 py-2.5 text-sm">
            Is breakfast included?
          </div>
          <div className="max-w-[90%] rounded-2xl rounded-tl-md bg-white/10 px-3.5 py-2.5 text-sm leading-relaxed">
            Yes, breakfast is included with every room{form.useEmoji ? " 🍳" : ""}.
            {form.signOff ? <span className="mt-1 block text-indigo-200/70">{form.signOff}</span> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
  disabled,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex items-center gap-4 p-4">
      <div className="flex-1">
        <p className="text-sm font-medium text-slate-800">{title}</p>
        <p className="text-xs text-slate-500">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={(value) => onChange(Boolean(value))} disabled={disabled} />
    </div>
  );
}

function Channels({ slug }: { slug: string }) {
  const { data, isPending } = useChannels(slug);
  if (isPending || !data) return <Skeleton className="h-64 rounded-2xl" />;

  const igExpiry = data.instagram.neverExpires
    ? "Token never expires"
    : data.instagram.expiresAt
      ? `Token expires ${shortTime(data.instagram.expiresAt)}`
      : null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ChannelCard
        logo={<WhatsAppLogo className="size-7" />}
        name="WhatsApp"
        connected={data.whatsapp.enabled && data.whatsapp.credentials}
        detail={data.whatsapp.displayName ?? (data.whatsapp.phoneNumberId ? `Number ID ${data.whatsapp.phoneNumberId}` : null)}
        footnote={data.whatsapp.credentials ? "Access token stored securely" : "No access token yet"}
        setup="pnpm wa:set-secret"
      />
      <ChannelCard
        logo={<InstagramLogo className="size-7" />}
        name="Instagram"
        connected={data.instagram.enabled && data.instagram.credentials}
        detail={data.instagram.username ? `@${data.instagram.username}` : null}
        footnote={igExpiry ?? (data.instagram.credentials ? "Token stored" : "No access token yet")}
        setup="pnpm ig:set-secret"
      />
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/50 p-5 md:col-span-2">
        <p className="text-sm font-medium text-slate-700">Connecting a channel</p>
        <p className="mt-1 text-sm text-slate-500">
          Channels are connected by your Mehmaan administrator with the command shown on each card. Tokens are encrypted
          and never shown in the dashboard.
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
  setup,
}: {
  logo: ReactNode;
  name: string;
  connected: boolean;
  detail: string | null;
  footnote: string;
  setup: string;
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
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>{footnote}</span>
        {!connected ? <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">{setup}</code> : null}
      </div>
    </div>
  );
}

function Team({ slug, editable }: { slug: string; editable: boolean }) {
  const { me } = useHotel();
  const { data, isPending } = useMembers(slug);
  const { add, remove } = useMemberActions(slug);
  const [form, setForm] = useState({ email: "", name: "", password: "", role: "staff" as "owner" | "staff" });
  const [needsPassword, setNeedsPassword] = useState(false);

  function invite() {
    add.mutate(
      {
        email: form.email,
        name: form.name || undefined,
        password: form.password || undefined,
        role: form.role,
      },
      {
        onSuccess: (result) => {
          toast.success(result.createdAccount ? "Account created and added" : "Added to the team");
          setForm({ email: "", name: "", password: "", role: "staff" });
          setNeedsPassword(false);
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code === "password_required") {
            setNeedsPassword(true);
            toast.message("This person is new — set a temporary password for them.");
          } else toast.error(error.message);
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <Panel title="Team members" description="Owners manage settings and knowledge; staff answer guests.">
        {isPending ? (
          <div className="space-y-2 p-5">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data?.map((member) => (
              <li key={member.id} className="flex items-center gap-3 px-5 py-3.5">
                <span className="grid size-9 place-items-center rounded-full bg-brand text-xs font-semibold text-white">
                  {initials(member.name || member.email || "?")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {member.name || member.email}
                    {member.userId === me.user.id ? <span className="ml-1.5 text-xs text-slate-400">(you)</span> : null}
                  </p>
                  <p className="truncate text-xs text-slate-500">{member.email}</p>
                </div>
                <Pill tone={member.role === "owner" ? "indigo" : "slate"} className="capitalize">
                  {member.role}
                </Pill>
                {editable && member.userId !== me.user.id ? (
                  <button
                    aria-label={`Remove ${member.email}`}
                    className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    onClick={() =>
                      remove.mutate(member.id, {
                        onSuccess: () => toast("Removed from the team"),
                        onError: (error) => toast.error(error.message),
                      })
                    }
                  >
                    <Trash2 className="size-4" />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {editable ? (
        <Panel title="Add a teammate" description="Link an existing Mehmaan account, or create one with a temporary password.">
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Email">
              <input
                className="field"
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </Field>
            <Field label="Role">
              <select
                className="field"
                value={form.role}
                onChange={(event) => setForm({ ...form, role: event.target.value as "owner" | "staff" })}
              >
                <option value="staff">Staff — inbox and leads</option>
                <option value="owner">Owner — everything</option>
              </select>
            </Field>
            {needsPassword ? (
              <>
                <Field label="Name">
                  <input className="field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                </Field>
                <Field label="Temporary password" hint="At least 8 characters. Share it privately.">
                  <input
                    className="field"
                    type="password"
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(event) => setForm({ ...form, password: event.target.value })}
                  />
                </Field>
              </>
            ) : null}
          </div>
          <div className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
            <Button disabled={!form.email.includes("@") || add.isPending} onClick={invite}>
              {add.isPending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
              Add to team
            </Button>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}

function Widget({ settings }: { settings: HotelSettings }) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const snippet = `<script src="${origin}/widget.js" data-hotel="${settings.slug}" async></script>`;
  const [copied, setCopied] = useState(false);

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <Panel title="Add the chat widget to your website" description="Guests chat with your assistant right on your site.">
        <div className="space-y-5 p-5">
          <ol className="space-y-3 text-sm text-slate-600">
            {[
              "Copy the snippet below.",
              "Paste it just before the closing </body> tag on every page of your site.",
              "A chat bubble appears in the corner. Conversations land in your inbox.",
            ].map((step, index) => (
              <li key={step} className="flex gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <div className="relative overflow-hidden rounded-xl bg-[#0f0d2e] p-4 pr-24">
            <code className="block break-all font-mono text-[13px] leading-relaxed text-teal-200">{snippet}</code>
            <Button
              size="sm"
              variant="secondary"
              className="absolute right-3 top-3"
              onClick={() => {
                void navigator.clipboard.writeText(snippet).then(() => {
                  setCopied(true);
                  toast.success("Snippet copied");
                  window.setTimeout(() => setCopied(false), 2000);
                });
              }}
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <a
            href={`/embed/${settings.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline"
          >
            Open the chat on its own page
            <ExternalLink className="size-3.5" />
          </a>
        </div>
      </Panel>
      <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-lift">
        <iframe
          title="Chat widget preview"
          src={`/embed/${settings.slug}?preview=1`}
          className="h-[520px] w-full"
        />
      </div>
    </div>
  );
}
