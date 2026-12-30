"use client";

import { Globe, MessageSquareText, PhoneCall, Search, UserPlus } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { toast } from "sonner";
import { InstagramLogo, WhatsAppLogo } from "@/components/brand/channel-logos";
import { LEAD_STATUS_LABEL, LeadStatusPill, leadName, phoneText } from "@/components/leads/lead-bits";
import { Chip } from "@/components/products/chip";
import { useHotel } from "@/components/shell/hotel-context";
import { canManage, EmptyState, PageBody, PageHeader, Panel } from "@/components/shell/page";
import { Skeleton } from "@/components/ui/skeleton";
import { shortTime } from "@/lib/format";
import { requirementExtras, requirementSummary } from "@/lib/realty";
import { cn } from "@/lib/utils";
import {
  REALTY_LEAD_STATUSES,
  useLeads,
  useMembers,
  useUpdateLead,
  type Lead,
  type LeadStatus,
  type Member,
} from "@/lib/workspace";

type Whose = "all" | "me" | "none";
const WHOSE: Array<{ key: Whose; label: string }> = [
  { key: "all", label: "Everyone" },
  { key: "me", label: "Mine" },
  { key: "none", label: "Unassigned" },
];

function SourceLogo({ source }: { source: string }) {
  if (source === "whatsapp") return <WhatsAppLogo className="size-4" />;
  if (source === "instagram") return <InstagramLogo className="size-4" />;
  return <Globe className="size-4 text-sky-500" />;
}

const memberName = (member: Member) => member.name?.trim() || member.email || "Team member";

/** Callbacks nobody has picked up yet first, then the most recent. */
function byUrgency(a: Lead, b: Lead): number {
  const waiting = (lead: Lead) => (lead.callback?.requested && lead.status === "new" ? 1 : 0);
  return waiting(b) - waiting(a) || b.lastActivityAt.localeCompare(a.lastActivityAt);
}

export function LeadsScreen() {
  const { hotel: business } = useHotel();
  const editable = canManage(business.role);
  const [status, setStatus] = useState<LeadStatus | "all">("all");
  const [whose, setWhose] = useState<Whose>("all");
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search);
  const { data, isPending } = useLeads(business.slug, status, q, whose === "all" ? undefined : whose);
  const { data: members } = useMembers(business.slug);
  const update = useUpdateLead(business.slug);

  const counts = data?.byStatus ?? {};
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const tabs: Array<{ key: LeadStatus | "all"; label: string; count: number }> = [
    { key: "all", label: "All leads", count: total },
    ...REALTY_LEAD_STATUSES.map((key) => ({ key, label: LEAD_STATUS_LABEL[key], count: counts[key] ?? 0 })),
  ];
  const leads = useMemo(() => [...(data?.leads ?? [])].sort(byUrgency), [data]);
  const team = members ?? [];

  const change = (lead: Lead, patch: { status?: LeadStatus; assignedTo?: string | null }, done: string) =>
    update.mutate(
      { id: lead.id, ...patch },
      { onSuccess: () => toast.success(done), onError: (error) => toast.error(error.message) },
    );

  return (
    <PageBody>
      <PageHeader
        title="Leads"
        description="People your assistant spoke to about buying or renting, with what they are looking for. Assign each one to someone on the team."
      />

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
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
              placeholder="Search name, phone or @handle"
              className="field pl-9"
              aria-label="Search leads"
            />
          </div>
          <div className="flex gap-2" role="group" aria-label="Whose leads">
            {WHOSE.map((option) => (
              <Chip key={option.key} selected={whose === option.key} onClick={() => setWhose(option.key)}>
                {option.label}
              </Chip>
            ))}
          </div>
          <p className="ml-auto text-xs text-slate-500">{data ? `${leads.length} shown` : ""}</p>
        </div>

        {isPending && !data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-14 w-full" />
            ))}
          </div>
        ) : leads.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-medium uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Looking for</th>
                  <th className="px-5 py-3">Assigned to</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Last active</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads.map((lead) => {
                  const summary = requirementSummary(lead.requirement);
                  const extras = requirementExtras(lead.requirement);
                  const owner = team.find((member) => member.userId === lead.assignedTo);
                  return (
                    <tr key={lead.id} className="align-top transition hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100">
                            <SourceLogo source={lead.source} />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">{leadName(lead)}</p>
                            <p className="truncate text-xs text-slate-500">
                              {[lead.phone ? phoneText(lead.phone) : null, lead.username ? `@${lead.username}` : null]
                                .filter(Boolean)
                                .join(" · ") || "No phone yet"}
                            </p>
                            {lead.callback?.requested ? (
                              <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200">
                                <PhoneCall className="size-3" />
                                Call back · {shortTime(lead.callback.at)}
                                {lead.callback.count > 1 ? ` · asked ${lead.callback.count}×` : ""}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="max-w-80 px-5 py-3.5">
                        {summary.length ? (
                          <p className="text-slate-800">{summary.join(" · ")}</p>
                        ) : (
                          <p className="text-slate-400">Not said yet</p>
                        )}
                        {extras.length ? <p className="mt-0.5 text-xs text-slate-500">{extras.join(" · ")}</p> : null}
                        {lead.listingCodes.length ? (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {lead.listingCodes.map((code) => (
                              <span
                                key={code}
                                className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700"
                              >
                                {code}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5">
                        {editable ? (
                          <select
                            value={lead.assignedTo ?? ""}
                            onChange={(event) => {
                              const userId = event.target.value || null;
                              const member = team.find((item) => item.userId === userId);
                              change(
                                lead,
                                { assignedTo: userId },
                                member ? `Assigned to ${memberName(member)}` : "Unassigned",
                              );
                            }}
                            className="field h-8 w-44"
                            aria-label={`Assign ${leadName(lead)}`}
                          >
                            <option value="">Unassigned</option>
                            {team.map((member) => (
                              <option key={member.userId} value={member.userId}>
                                {memberName(member)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-slate-600">{owner ? memberName(owner) : "Unassigned"}</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        {editable ? (
                          <select
                            value={lead.status}
                            onChange={(event) => {
                              const next = event.target.value as LeadStatus;
                              change(lead, { status: next }, `Marked ${LEAD_STATUS_LABEL[next]}`);
                            }}
                            className="field h-8 w-32"
                            aria-label={`Status for ${leadName(lead)}`}
                          >
                            {REALTY_LEAD_STATUSES.map((option) => (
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
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={UserPlus}
            title={search || status !== "all" || whose !== "all" ? "No leads match" : "No leads yet"}
            description="When someone tells the assistant what they want to buy or rent, or asks to be called back, they appear here."
          />
        )}
      </Panel>
    </PageBody>
  );
}
