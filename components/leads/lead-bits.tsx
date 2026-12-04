import { Pill } from "@/components/shell/page";
import type { Lead, LeadStatus } from "@/lib/workspace";

export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  booked: "Booked",
  lost: "Lost",
};

const TONE: Record<LeadStatus, "indigo" | "amber" | "emerald" | "slate"> = {
  new: "indigo",
  contacted: "amber",
  booked: "emerald",
  lost: "slate",
};

export function LeadStatusPill({ status }: { status: LeadStatus }) {
  return <Pill tone={TONE[status] ?? "slate"}>{LEAD_STATUS_LABEL[status] ?? status}</Pill>;
}

export function leadName(lead: Lead): string {
  return lead.name?.trim() || (lead.username ? `@${lead.username}` : null) || (lead.phone ? `+${lead.phone}` : "Guest");
}
