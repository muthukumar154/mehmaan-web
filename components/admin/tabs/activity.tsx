"use client";

import { History } from "lucide-react";
import { EmptyState, Panel, Pill } from "@/components/shell/page";
import { Skeleton } from "@/components/ui/skeleton";
import { useHotelActivity } from "@/lib/admin";
import { shortTime } from "@/lib/format";
import { useBusinessWords } from "../scope";

/** Human labels for audit actions; unknown actions are shown as recorded. */
const ACTIONS: Record<string, { label: string; tone: "slate" | "indigo" | "amber" | "rose" | "emerald" | "violet" }> = {
  "hotel.create": { label: "Hotel created", tone: "emerald" },
  "hotel.update": { label: "Settings updated", tone: "slate" },
  "hotel.status": { label: "Status changed", tone: "amber" },
  "agent.update": { label: "Agent updated", tone: "violet" },
  "booking.update": { label: "Booking updated", tone: "indigo" },
  "channels.update": { label: "Channels updated", tone: "indigo" },
  "secret.set": { label: "Credential set", tone: "indigo" },
  "secret.clear": { label: "Credential cleared", tone: "amber" },
  "secret.reveal": { label: "Credential revealed", tone: "rose" },
  "secret.reveal_denied": { label: "Reveal denied", tone: "rose" },
  "meta_app.set": { label: "Meta app set", tone: "indigo" },
  "meta_app.clear": { label: "Meta app removed", tone: "amber" },
  "member.add": { label: "Member added", tone: "emerald" },
  "member.remove": { label: "Member removed", tone: "amber" },
  "conversation.assign": { label: "Conversation assigned", tone: "slate" },
  "conversation.resume": { label: "Assistant turned on", tone: "emerald" },
  "product.create": { label: "Product added", tone: "emerald" },
  "product.update": { label: "Product updated", tone: "slate" },
  "product.stock": { label: "Stock changed", tone: "indigo" },
  "product.delete": { label: "Product deleted", tone: "rose" },
  "product.import": { label: "Products imported", tone: "emerald" },
  "product.types": { label: "Product types changed", tone: "violet" },
  "product.size_chart": { label: "Size chart updated", tone: "violet" },
};

export function ActivityTab({ slug }: { slug: string }) {
  const { data, isPending } = useHotelActivity(slug);
  const words = useBusinessWords();

  return (
    <Panel title="Activity" description={`Configuration changes and credential reveals for this ${words.one}, newest first.`}>
      {isPending ? (
        <div className="space-y-2 p-5">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-10" />
          ))}
        </div>
      ) : data?.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs font-medium uppercase tracking-wide text-slate-400">
                <th className="px-5 py-3">When</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Details</th>
                <th className="px-5 py-3">By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((entry) => {
                const meta = ACTIONS[entry.action] ?? { label: entry.action, tone: "slate" as const };
                return (
                  <tr key={entry.id} className="align-top">
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">{shortTime(entry.createdAt)}</td>
                    <td className="px-5 py-3">
                      <Pill tone={meta.tone}>{meta.label}</Pill>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-600">{describe(entry.metadata)}</td>
                    <td className="px-5 py-3 text-slate-600">{entry.actor}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={History} title="No activity yet" description={`Changes made here and by the ${words.one}'s owners appear in this log.`} />
      )}
    </Panel>
  );
}

function describe(metadata: Record<string, unknown> | null): string {
  if (!metadata) return "—";
  if ("assignedTo" in metadata) return metadata.assignedTo ? "assigned to a teammate" : "unassigned";
  if (typeof metadata.key === "string") return metadata.key;
  if (Array.isArray(metadata.fields)) return (metadata.fields as string[]).join(", ") || "—";
  if (typeof metadata.from === "string" && typeof metadata.to === "string") return `${metadata.from} → ${metadata.to}`;
  const text = JSON.stringify(metadata);
  return text.length > 80 ? `${text.slice(0, 79)}…` : text;
}
