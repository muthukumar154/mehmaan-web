"use client";

import { BookOpen, Bot, CalendarCheck, KeyRound, Loader2, MessagesSquare, Plug, Shirt, Users, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Panel, Pill, StatCard } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useConfigActions, type HotelConfig } from "@/lib/admin";
import { shortTime } from "@/lib/format";
import { industryOf } from "@/lib/industry";
import { useProducts } from "@/lib/products";
import { useAdminOverview } from "@/lib/workspace";
import { useBusinessWords } from "../scope";

type Tab = "agent" | "booking" | "products" | "shop-info" | "channels" | "members";

interface Check {
  icon: LucideIcon;
  title: string;
  value: string;
  tone: "emerald" | "slate" | "amber";
  tab: Tab;
}

export function OverviewTab({ config, onOpenTab }: { config: HotelConfig; onOpenTab: (tab: Tab) => void }) {
  const { hotel, agent, booking, channels } = config;
  const overview = useAdminOverview();
  const words = useBusinessWords();
  const kind = industryOf(hotel);
  const shop = kind === "retail";
  // Djubo is a hotel booking system.
  const secrets = config.secrets.filter((secret) => kind === "hotel" || !secret.key.startsWith("djubo."));
  const products = useProducts(hotel.slug, { q: "", type: "", stock: "", page: 1 }, shop).data?.shopTotal;
  const row = overview.data?.hotels.find((candidate) => candidate.slug === hotel.slug);
  const enabledAgents = Object.values(agent.specialists).filter((specialist) => specialist.enabled).length;
  const storedSecrets = secrets.filter((secret) => secret.configured).length;
  const channelCount = [channels.whatsappEnabled, channels.instagramEnabled].filter(Boolean).length;

  const hotelChecks: Check[] = [
    {
      icon: Bot,
      title: "Agent",
      value: agent.orchestrator ? `Specialist agents · ${enabledAgents} of 4 on` : "Single assistant",
      tone: agent.orchestrator ? "emerald" : "slate",
      tab: "agent",
    },
    {
      icon: CalendarCheck,
      title: "Booking provider",
      value:
        booking.type === "djubo"
          ? booking.djuboAvailable
            ? "Djubo · live quotes"
            : "Djubo · client pending (enquiry only)"
          : "Enquiry only",
      tone: booking.type === "djubo" ? (booking.djuboAvailable ? "emerald" : "amber") : "slate",
      tab: "booking",
    },
  ];
  const shopChecks: Check[] = [
    {
      icon: Shirt,
      title: "Products",
      value: products === undefined ? "Loading…" : products ? `${products} added` : "None yet",
      tone: products ? "emerald" : "slate",
      tab: "products",
    },
    {
      icon: BookOpen,
      title: "Shop info",
      value: hotel.kbVersion ? "Added" : "Nothing added yet",
      tone: hotel.kbVersion ? "emerald" : "slate",
      tab: "shop-info",
    },
  ];
  const checks: Check[] = [
    // Real estate has no agent or booking setup here; its listings live in its own app.
    ...(shop ? shopChecks : kind === "hotel" ? hotelChecks : []),
    {
      icon: Plug,
      title: "Channels",
      value: channelCount
        ? [channels.whatsappEnabled && "WhatsApp", channels.instagramEnabled && "Instagram"].filter(Boolean).join(" · ")
        : "Web chat only",
      tone: channelCount ? "emerald" : "slate",
      tab: "channels",
    },
    {
      icon: KeyRound,
      title: "Credentials",
      value: `${storedSecrets} of ${secrets.length} stored${secrets.some((secret) => secret.unreadable) ? " · one can't be decrypted" : ""}`,
      tone: secrets.some((secret) => secret.unreadable) ? "amber" : storedSecrets ? "emerald" : "slate",
      tab: "channels",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Conversations" value={row?.conversations ?? "–"} icon={MessagesSquare} tone="violet" />
        <StatCard label="Team members" value={row?.members ?? "–"} icon={Users} tone="teal" />
        <StatCard
          label={shop ? "Shop info" : kind === "realty" ? "Business info" : "Knowledge base"}
          value={`v${hotel.kbVersion}`}
          hint={hotel.lastIngestedAt ? `Updated ${shortTime(hotel.lastIngestedAt)}` : "Nothing ingested yet"}
          icon={CalendarCheck}
        />
      </div>

      <Panel title="Configuration" description={`Where this ${words.one} stands. Click a row to change it.`}>
        <ul className="divide-y divide-slate-100">
          {checks.map((check) => {
            const Icon = check.icon;
            return (
              <li key={check.title}>
                <button
                  onClick={() => onOpenTab(check.tab)}
                  className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-slate-50"
                >
                  <Icon className="size-4 text-slate-400" />
                  <span className="w-40 shrink-0 text-sm font-medium text-slate-700">{check.title}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-600">{check.value}</span>
                  <Pill tone={check.tone}>{check.tone === "emerald" ? "Ready" : check.tone === "amber" ? "Check" : "Off"}</Pill>
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>

      <StatusPanel slug={hotel.slug} status={hotel.status} name={hotel.name} />
    </div>
  );
}

function StatusPanel({ slug, status, name }: { slug: string; status: string; name: string }) {
  const { status: save } = useConfigActions(slug);
  const words = useBusinessWords();
  const [confirming, setConfirming] = useState(false);
  const active = status === "active";
  const next = active ? "paused" : "active";

  return (
    <Panel
      title={`${words.One} status`}
      description={`A paused ${words.one} stops answering ${words.customers} on every channel; its data is kept.`}
    >
      <div className="flex flex-wrap items-center gap-4 p-5">
        <Pill tone={active ? "emerald" : "amber"} className="capitalize">
          {status}
        </Pill>
        <p className="flex-1 text-sm text-slate-600">
          {active
            ? `The assistant is answering ${words.customers}.`
            : `The assistant is off and the widget shows the ${words.one} as unavailable.`}
        </p>
        <Button variant={active ? "outline" : "default"} onClick={() => setConfirming(true)}>
          {active ? `Pause ${words.one}` : `Reactivate ${words.one}`}
        </Button>
      </div>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{active ? `Pause ${name}?` : `Reactivate ${name}?`}</DialogTitle>
            <DialogDescription>
              {active
                ? "The assistant stops replying on web chat, WhatsApp and Instagram until you reactivate it."
                : `The assistant starts answering ${words.customers} again right away.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              variant={active ? "destructive" : "default"}
              disabled={save.isPending}
              onClick={() =>
                save.mutate(next, {
                  onSuccess: () => {
                    toast.success(active ? `${words.One} paused` : `${words.One} reactivated`);
                    setConfirming(false);
                  },
                  onError: (error) => toast.error(error.message),
                })
              }
            >
              {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {active ? "Pause" : "Reactivate"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
