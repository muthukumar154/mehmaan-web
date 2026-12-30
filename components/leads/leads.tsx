"use client";

import { Globe, MessageSquareText, Search, UserPlus } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { toast } from "sonner";
import { InstagramLogo, WhatsAppLogo } from "@/components/brand/channel-logos";
import { canManage, EmptyState, PageBody, PageHeader, Panel } from "@/components/shell/page";
import { useHotel } from "@/components/shell/hotel-context";
import { Skeleton } from "@/components/ui/skeleton";
import { shortTime } from "@/lib/format";
import { LEAD_STATUSES, useLeads, useUpdateLead, type LeadStatus } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import { LEAD_STATUS_LABEL, LeadStatusPill, leadName, phoneText } from "./lead-bits";

function SourceLogo({ source }: { source: string }) {
  if (source === "whatsapp") return <WhatsAppLogo className="size-4" />;
  if (source === "instagram") return <InstagramLogo className="size-4" />;
  return <Globe className="size-4 text-sky-500" />;
}

export function Leads() {
  const { hotel } = useHotel();
  const [status, setStatus] = useState<LeadStatus | "all">("all");
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search);
  const { data, isPending } = useLeads(hotel.slug, status, q);
  const update = useUpdateLead(hotel.slug);
  const editable = canManage(hotel.role);

  const counts = data?.byStatus ?? {};
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const tabs: Array<{ key: LeadStatus | "all"; label: string; count: number }> = [
    { key: "all", label: "All leads", count: total },
    ...LEAD_STATUSES.map((key) => ({ key, label: LEAD_STATUS_LABEL[key], count: counts[key] ?? 0 })),
  ];

  return (
    <PageBody>
      <PageHeader
        title="Leads"
        description="Guests your assistant identified as potential bookings, across WhatsApp, Instagram and your website."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setStatus(tab.key)}
            className={cn(
              "rounded-2xl border p-4 text-left transition",
              status === tab.key
                ? "border-transparent bg-brand text-white shadow-lift"
                : "border-slate-200/70 bg-white shadow-soft hover:-translate-y-0.5",
            )}
          >
            <p className={cn("text-xs font-medium", status === tab.key ? "text-indigo-100" : "text-slate-500")}>
              {tab.label}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{tab.count}</p>
          </button>
        ))}
      </div>

      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, phone, @handle or email"
              className="field pl-9"
              aria-label="Search leads"
            />
          </div>
          <p className="ml-auto text-xs text-slate-500">{data ? `${data.leads.length} shown` : ""}</p>
        </div>

        {isPending && !data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : data?.leads.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-medium uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3">Guest</th>
                  <th className="px-5 py-3">Interested in</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Last active</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.leads.map((lead) => (
                  <tr key={lead.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-full bg-slate-100">
                          <SourceLogo source={lead.source} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">{leadName(lead)}</p>
                          <p className="truncate text-xs text-slate-500">
                            {[lead.phone ? phoneText(lead.phone) : null, lead.username ? `@${lead.username}` : null, lead.email]
                              .filter(Boolean)
                              .join(" · ") || "No contact details"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{lead.intent?.replace(/_/g, " ") ?? "General enquiry"}</td>
                    <td className="px-5 py-3.5">
                      {editable ? (
                        <select
                          value={lead.status}
                          onChange={(event) =>
                            update.mutate(
                              { id: lead.id, status: event.target.value as LeadStatus },
                              {
                                onSuccess: () => toast.success(`Marked ${LEAD_STATUS_LABEL[event.target.value as LeadStatus]}`),
                                onError: (error) => toast.error(error.message),
                              },
                            )
                          }
                          className="field h-8 w-32"
                          aria-label={`Status for ${leadName(lead)}`}
                        >
                          {LEAD_STATUSES.map((option) => (
                            <option key={option} value={option}>
                              {LEAD_STATUS_LABEL[option]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <LeadStatusPill status={lead.status} />
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">{shortTime(lead.lastActivityAt)}</td>
                    <td className="px-5 py-3.5 text-right">
                      {lead.conversationId ? (
                        <Link
                          href={`/inbox/${lead.conversationId}`}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                        >
                          <MessageSquareText className="size-3.5" />
                          Open chat
                        </Link>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={UserPlus}
            title={search || status !== "all" ? "No leads match" : "No leads yet"}
            description="When a guest asks about rooms, rates or a booking, the assistant records them here."
          />
        )}
      </Panel>
    </PageBody>
  );
}
