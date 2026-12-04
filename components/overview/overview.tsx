"use client";

import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CircleHelp,
  Hand,
  MessagesSquare,
  Sparkles,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { InstagramLogo, WhatsAppLogo } from "@/components/brand/channel-logos";
import { EmptyState, PageBody, PageHeader, Panel, Pill, StatCard } from "@/components/shell/page";
import { useHotel } from "@/components/shell/hotel-context";
import { Skeleton } from "@/components/ui/skeleton";
import { shortTime } from "@/lib/format";
import { useOverview } from "@/lib/workspace";
import { LeadStatusPill, leadName } from "@/components/leads/lead-bits";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function Overview() {
  const { me, hotel } = useHotel();
  const { data, isPending } = useOverview(hotel.slug);
  const firstName = me.user.name?.split(" ")[0] ?? "";

  const channels = data?.conversations.byChannel ?? {};
  const channelTotal = Object.values(channels).reduce((sum, count) => sum + count, 0) || 1;
  const channelRows = [
    { key: "whatsapp", label: "WhatsApp", logo: <WhatsAppLogo className="size-4" />, color: "bg-[#25D366]" },
    { key: "instagram", label: "Instagram", logo: <InstagramLogo className="size-4" />, color: "bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600" },
    { key: "web", label: "Website chat", logo: <span className="size-4 rounded-full bg-sky-500" />, color: "bg-sky-500" },
  ];

  return (
    <PageBody>
      <PageHeader
        eyebrow={hotel.name}
        title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
        description="Here's what your assistant has been up to."
        actions={
          <Link
            href="/inbox"
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white shadow-lift transition hover:opacity-95"
          >
            <MessagesSquare className="size-4" />
            Open inbox
          </Link>
        }
      />

      {data && data.conversations.waitingHuman > 0 ? (
        <Link
          href="/inbox"
          className="group flex items-center gap-4 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-4 shadow-soft transition hover:shadow-lift"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-400/90 text-amber-950">
            <Hand className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-amber-950">
              {data.conversations.waitingHuman} guest{data.conversations.waitingHuman === 1 ? " is" : "s are"} waiting for
              a person
            </p>
            <p className="text-sm text-amber-900/70">The bot handed these over. Reply from the inbox.</p>
          </div>
          <ArrowRight className="size-5 text-amber-700 transition group-hover:translate-x-1" />
        </Link>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {isPending || !data ? (
          Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-32 rounded-2xl" />)
        ) : (
          <>
            <StatCard
              label="Active in last 24h"
              value={data.conversations.activeToday}
              hint={`${data.conversations.total} conversations in total`}
              icon={MessagesSquare}
              tone="indigo"
            />
            <StatCard
              label="Waiting for you"
              value={data.conversations.waitingHuman}
              hint="Handed over by the bot"
              icon={Hand}
              tone="amber"
            />
            <StatCard
              label="Leads captured"
              value={data.leads.total}
              hint={`${data.leads.byStatus.new ?? 0} new · ${data.leads.byStatus.booked ?? 0} booked`}
              icon={UserPlus}
              tone="teal"
            />
            <Link href="/inquiries" className="block">
              <StatCard
                label="Open enquiries"
                value={data.inquiries.open}
                hint={`${data.inquiries.byStatus.waiting_user ?? 0} awaiting confirmation`}
                icon={CalendarCheck}
                tone="rose"
              />
            </Link>
            <StatCard
              label="Unanswered questions"
              value={data.gaps.open}
              hint="Teach the bot to answer these"
              icon={CircleHelp}
              tone="violet"
            />
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title="Questions the bot couldn't answer"
          description="Answer once and the bot uses it from then on."
          action={
            <Link href="/questions" className="text-xs font-medium text-indigo-600 hover:underline">
              View all
            </Link>
          }
        >
          {data?.recentGaps.length ? (
            <ul className="divide-y divide-slate-100">
              {data.recentGaps.map((gap) => (
                <li key={gap.id} className="flex items-center gap-4 px-5 py-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-600">
                    <CircleHelp className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{gap.question}</p>
                    <p className="text-xs text-slate-500">
                      Asked {gap.occurrences}× · last {shortTime(gap.lastAskedAt)}
                    </p>
                  </div>
                  <Link
                    href={`/questions?answer=${gap.id}`}
                    className="shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    Answer
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Sparkles}
              title={isPending ? "Loading…" : "Nothing unanswered"}
              description={isPending ? undefined : "When a guest asks something the bot doesn't know, it shows up here."}
            />
          )}
        </Panel>

        <Panel title="Where guests reach you" description="Conversations by channel">
          <div className="space-y-4 p-5">
            {channelRows.map((row) => {
              const count = channels[row.key] ?? 0;
              const percent = Math.round((count / channelTotal) * 100);
              return (
                <div key={row.key}>
                  <div className="mb-1.5 flex items-center gap-2 text-sm">
                    {row.logo}
                    <span className="font-medium text-slate-700">{row.label}</span>
                    <span className="ml-auto tabular-nums text-slate-500">{count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${row.color} transition-all`} style={{ width: `${percent}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="border-t border-slate-100 px-5 py-4">
            <Link href="/knowledge" className="flex items-center gap-3 text-sm group">
              <span className="grid size-8 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
                <BookOpen className="size-4" />
              </span>
              <span className="flex-1">
                <span className="block font-medium text-slate-800">Knowledge base</span>
                <span className="block text-xs text-slate-500">
                  {data?.knowledge.lastIngestedAt
                    ? `Updated ${shortTime(data.knowledge.lastIngestedAt)}`
                    : `Version ${data?.knowledge.version ?? 0}`}
                </span>
              </span>
              <ArrowRight className="size-4 text-slate-400 transition group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Panel>
      </div>

      <Panel
        title="Latest leads"
        description="Guests the assistant identified as potential bookings"
        action={
          <Link href="/leads" className="text-xs font-medium text-indigo-600 hover:underline">
            View all
          </Link>
        }
      >
        {data?.recentLeads.length ? (
          <ul className="grid divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5">
            {data.recentLeads.map((lead) => (
              <li key={lead.id} className="p-5 sm:border-r sm:border-slate-100 last:border-r-0">
                <div className="flex items-center gap-2">
                  {lead.source === "instagram" ? <InstagramLogo /> : lead.source === "whatsapp" ? <WhatsAppLogo /> : null}
                  <p className="truncate text-sm font-medium text-slate-900">{leadName(lead)}</p>
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">{lead.intent ?? "General enquiry"}</p>
                <div className="mt-3 flex items-center justify-between">
                  <LeadStatusPill status={lead.status} />
                  <span className="text-[11px] text-slate-400">{shortTime(lead.lastActivityAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={UserPlus} title={isPending ? "Loading…" : "No leads yet"} />
        )}
      </Panel>
      <p className="sr-only">
        <Pill>{hotel.role}</Pill>
      </p>
    </PageBody>
  );
}
