import { Bot, Hand, Search } from "lucide-react";
import { InstagramLogo, WhatsAppLogo } from "@/components/brand/channel-logos";

const ROWS = [
  { name: "Ananya S.", channel: "whatsapp", text: "Can we get a late check-out on Sunday?", badge: "Needs you", time: "now" },
  { name: "@wanderwithkabir", channel: "instagram", text: "Bot: Yes! Our rooftop café is open till 11 pm.", time: "2m" },
  { name: "Rahul M.", channel: "whatsapp", text: "Bot: Airport pickup is ₹1,200 one way.", time: "8m" },
  { name: "Meera K.", channel: "instagram", text: "Is the pool heated in winter?", time: "15m" },
];

/** An illustrative staff inbox (fictional guests). */
export function InboxPreview() {
  return (
    <div className="relative">
      <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-tr from-indigo-500/30 to-teal-400/20 blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-white shadow-2xl">
        <div className="flex items-center gap-1.5 border-b bg-slate-50 px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-rose-400" />
          <span className="size-2.5 rounded-full bg-amber-400" />
          <span className="size-2.5 rounded-full bg-emerald-400" />
          <span className="ml-3 text-[11px] text-slate-400">Mehmaan AI · Inbox</span>
        </div>
        <div className="grid md:grid-cols-[260px_1fr]">
          <div className="border-r">
            <div className="flex items-center justify-between px-4 pt-3">
              <p className="text-sm font-semibold text-[#1E1B4B]">Inbox</p>
              <span className="flex items-center gap-1 text-[10px] text-teal-700">
                <span className="size-1.5 animate-pulse rounded-full bg-teal-500" />
                Live
              </span>
            </div>
            <div className="mx-3 mt-2 flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] text-slate-400">
              <Search className="size-3" /> Search guests
            </div>
            <ul className="mt-2">
              {ROWS.map((row, index) => (
                <li key={row.name} className={`border-b px-4 py-2.5 ${index === 0 ? "bg-indigo-50/70" : ""}`}>
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-slate-900">{row.name}</span>
                    {row.channel === "whatsapp" ? <WhatsAppLogo className="size-3" /> : <InstagramLogo className="size-3" />}
                    <span className="ml-auto text-[10px] text-slate-400">{row.time}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="truncate text-[11px] text-slate-500">{row.text}</span>
                    {row.badge ? (
                      <span className="shrink-0 rounded-full bg-amber-100 px-1.5 text-[9px] font-medium text-amber-800">
                        {row.badge}
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="hidden flex-col bg-slate-50/70 md:flex">
            <div className="flex items-center gap-2 border-b bg-white px-4 py-2.5">
              <span className="text-sm font-semibold text-[#1E1B4B]">Ananya S.</span>
              <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                <Hand className="size-3" /> Bot paused
              </span>
              <span className="ml-auto rounded-lg bg-brand px-2.5 py-1 text-[10px] font-medium text-white">Hand back to bot</span>
            </div>
            <div className="flex-1 space-y-2.5 p-4 text-[12px]">
              <p className="w-fit max-w-[75%] rounded-2xl rounded-bl-md border bg-white px-3 py-2">
                Hi, we&apos;re checking out Sunday. Can we get a late check-out?
              </p>
              <p className="ml-auto flex w-fit max-w-[75%] items-start gap-1.5 rounded-2xl rounded-br-md bg-[#1E1B4B] px-3 py-2 text-white">
                <Bot className="mt-0.5 size-3 shrink-0 text-teal-300" />
                Let me check with the front desk for you — one moment!
              </p>
              <p className="ml-auto w-fit max-w-[75%] rounded-2xl rounded-br-md bg-[#4338CA] px-3 py-2 text-white">
                Hi Ananya, this is Priya from the front desk. 2 pm works — enjoy your stay! 😊
              </p>
            </div>
            <div className="border-t bg-white p-3">
              <div className="rounded-lg border px-3 py-2 text-[11px] text-slate-400">Type a reply…</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
