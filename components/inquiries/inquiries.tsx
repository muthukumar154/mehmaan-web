"use client";

import { CalendarCheck, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { canManage, EmptyState, PageBody, PageHeader, Panel, Pill } from "@/components/shell/page";
import { useHotel } from "@/components/shell/hotel-context";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";
import { shortTime } from "@/lib/format";
import {
  INQUIRY_STAFF_STATUSES,
  INQUIRY_STATUSES,
  useInquiries,
  useUpdateInquiry,
  type Inquiry,
  type InquiryStatus,
} from "@/lib/workspace";
import { cn } from "@/lib/utils";

const labels = copy.inquiries.labels;

const TONE: Record<InquiryStatus, "indigo" | "amber" | "emerald" | "slate" | "rose"> = {
  collecting: "amber",
  waiting_user: "indigo",
  quoted: "indigo",
  won: "emerald",
  lost: "rose",
};

/** "12 Jan" or "12 Jan → 14 Jan"; null when the guest gave no dates yet. */
function stayRange(stay: Inquiry["stay"]): string {
  const format = (iso: string | null) => {
    if (!iso) return null;
    const date = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(date);
  };
  const checkIn = format(stay.checkIn);
  const checkOut = format(stay.checkOut);
  if (!checkIn && !checkOut) return copy.inquiries.noDates;
  if (checkIn && checkOut) return `${checkIn} → ${checkOut}`;
  return checkIn ?? checkOut ?? copy.inquiries.noDates;
}

/** What still has to be asked, so staff know whether to wait or step in. */
function missing(inquiry: Inquiry): string[] {
  const fields: string[] = [];
  if (!inquiry.stay.checkIn) fields.push("check-in");
  if (!inquiry.stay.checkOut) fields.push("check-out");
  if (!inquiry.stay.adults && !inquiry.stay.children) fields.push("guests");
  if (!inquiry.stay.rooms) fields.push("rooms");
  return fields;
}

function guests(inquiry: Inquiry): string {
  const { adults, children } = inquiry.stay;
  const parts: string[] = [];
  if (adults) parts.push(`${adults} ${adults === 1 ? "adult" : "adults"}`);
  if (children) {
    const ages = inquiry.childAges?.length
      ? ` (ages ${inquiry.childAges.map((age) => (age === 0 ? "under 1" : age)).join(", ")})`
      : "";
    parts.push(`${children} ${children === 1 ? "child" : "children"}${ages}`);
  }
  return parts.join(", ") || "Not given";
}

export function Inquiries() {
  const { hotel } = useHotel();
  const [status, setStatus] = useState<InquiryStatus | "all">("all");
  const { data, isPending } = useInquiries(hotel.slug, status);
  const update = useUpdateInquiry(hotel.slug);
  const editable = canManage(hotel.role);

  const counts = data?.byStatus ?? {};
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const tabs: Array<{ key: InquiryStatus | "all"; count: number }> = [
    { key: "all", count: total },
    ...INQUIRY_STATUSES.map((key) => ({ key, count: counts[key] ?? 0 })),
  ];

  return (
    <PageBody>
      <PageHeader title={copy.inquiries.title} description={copy.inquiries.description} />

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
              {tab.key === "all" ? "All enquiries" : labels[tab.key]}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{tab.count}</p>
          </button>
        ))}
      </div>

      <Panel>
        {isPending && !data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : data?.inquiries.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-medium uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3">Guest</th>
                  <th className="px-5 py-3">Stay</th>
                  <th className="px-5 py-3">Room</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Received</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.inquiries.map((inquiry) => (
                  <tr key={inquiry.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-full bg-slate-100">
                          <CalendarCheck className="size-4 text-indigo-500" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">
                            {inquiry.guest.name?.trim() ||
                              (inquiry.guest.phone ? `+${inquiry.guest.phone.replace(/^\+/, "")}` : "Guest")}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {guests(inquiry)}
                            {inquiry.stay.rooms ? ` · ${inquiry.stay.rooms} room${inquiry.stay.rooms === 1 ? "" : "s"}` : ""}
                          </p>
                          {inquiry.guest.email ? (
                            <p className="truncate text-xs text-slate-400">{inquiry.guest.email}</p>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      <p>{stayRange(inquiry.stay)}</p>
                      {missing(inquiry).length ? (
                        <p className="text-xs text-amber-600">
                          {copy.inquiries.unfinished}: {missing(inquiry).join(", ")}
                        </p>
                      ) : null}
                      {inquiry.specialRequests ? (
                        <p className="mt-0.5 line-clamp-2 max-w-64 text-xs text-slate-500" title={inquiry.specialRequests}>
                          “{inquiry.specialRequests}”
                        </p>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {inquiry.room?.name ?? "Not chosen"}
                      {inquiry.room?.nightlyRate != null && inquiry.room.currency ? (
                        <p className="text-xs text-slate-500">
                          {inquiry.room.currency} {inquiry.room.nightlyRate}/night
                        </p>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5">
                      {editable && inquiry.status !== "collecting" && inquiry.status !== "waiting_user" ? (
                        <select
                          value={inquiry.status}
                          onChange={(event) =>
                            update.mutate(
                              {
                                id: inquiry.id,
                                status: event.target.value as (typeof INQUIRY_STAFF_STATUSES)[number],
                              },
                              {
                                onSuccess: () =>
                                  toast.success(
                                    `Marked ${labels[event.target.value as InquiryStatus]}`,
                                  ),
                                onError: (error) => toast.error(error.message),
                              },
                            )
                          }
                          className="field h-8 w-36"
                          aria-label="Enquiry status"
                        >
                          {INQUIRY_STAFF_STATUSES.map((option) => (
                            <option key={option} value={option}>
                              {labels[option]}
                            </option>
                          ))}
                        </select>
                      ) : editable && inquiry.status === "waiting_user" ? (
                        <select
                          defaultValue=""
                          onChange={(event) => {
                            if (!event.target.value) return;
                            update.mutate(
                              {
                                id: inquiry.id,
                                status: event.target.value as (typeof INQUIRY_STAFF_STATUSES)[number],
                              },
                              {
                                onSuccess: () =>
                                  toast.success(
                                    `Marked ${labels[event.target.value as InquiryStatus]}`,
                                  ),
                                onError: (error) => toast.error(error.message),
                              },
                            );
                          }}
                          className="field h-8 w-36"
                          aria-label="Enquiry status"
                        >
                          <option value="">{labels.waiting_user}</option>
                          {INQUIRY_STAFF_STATUSES.map((option) => (
                            <option key={option} value={option}>
                              {labels[option]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Pill tone={TONE[inquiry.status] ?? "slate"}>{labels[inquiry.status] ?? inquiry.status}</Pill>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">{shortTime(inquiry.createdAt)}</td>
                    <td className="px-5 py-3.5 text-right">
                      {inquiry.conversationId ? (
                        <Link
                          href={`/inbox?c=${inquiry.conversationId}`}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                        >
                          <MessageSquareText className="size-3.5" />
                          {copy.inquiries.openChat}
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
            icon={CalendarCheck}
            title={status !== "all" ? copy.inquiries.emptyFiltered : copy.inquiries.empty}
            description={copy.inquiries.emptyDescription}
          />
        )}
      </Panel>
    </PageBody>
  );
}
