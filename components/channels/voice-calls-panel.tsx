"use client";

import { PhoneCall } from "lucide-react";
import { toast } from "sonner";
import { Pill } from "@/components/shell/page";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useSaveVoice, useVoice } from "@/lib/voice";

/** "Answer WhatsApp calls with AI": the switch, and today's free calls. */
export function VoiceCallsPanel({ slug, editable }: { slug: string; editable: boolean }) {
  const { data, isPending, isError } = useVoice(slug);
  const save = useSaveVoice(slug);
  if (isPending) return <Skeleton className="h-28 rounded-2xl" />;
  if (isError || !data) return null;

  const { used, limit } = data.today;
  const full = used >= limit;
  const change = (enabled: boolean) =>
    save.mutate(enabled, {
      onSuccess: () => toast.success(enabled ? "Calls will be answered by AI." : "AI call answering is off."),
      onError: (error) => toast.error(error.message),
    });

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
          <PhoneCall className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-slate-900">Answer WhatsApp calls with AI</p>
            {data.enabled ? (
              full ? (
                <Pill tone="amber">Today&apos;s calls used</Pill>
              ) : (
                <Pill tone="emerald">On</Pill>
              )
            ) : (
              <Pill>Off</Pill>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            The assistant answers customers who call your WhatsApp number: stock, sizes, prices and shop questions
            from your products and knowledge base, and it can take an order. Calls it can&apos;t help with are flagged
            for you in the Inbox.
          </p>
          {!data.ready ? (
            <p className="mt-2 text-sm text-rose-600">The server has no Gemini key, so calls can&apos;t be answered yet.</p>
          ) : null}
        </div>
        <Switch
          checked={data.enabled}
          disabled={!editable || save.isPending}
          aria-label="Answer WhatsApp calls with AI"
          onCheckedChange={change}
        />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>
          <span className="font-medium text-slate-700">
            {used} of {limit}
          </span>{" "}
          free calls answered today
        </span>
        <span>Up to {data.maxConcurrent} at once</span>
        {data.inProgress ? <span className="text-emerald-700">{data.inProgress} on a call now</span> : null}
        <span>
          {full
            ? "Callers are asked to type until midnight."
            : "Over the limit, callers get a WhatsApp message asking them to type."}
        </span>
      </div>
    </div>
  );
}
