import { CheckCheck, Hand, UserPlus } from "lucide-react";
import { WhatsAppLogo } from "@/components/brand/channel-logos";

/** An illustrative WhatsApp conversation (fictional hotel and guest). */
export function HeroMockup() {
  return (
    <div className="relative mx-auto w-full max-w-[420px]">
      <div className="absolute -inset-10 rounded-full bg-gradient-to-tr from-indigo-600/40 via-violet-500/20 to-teal-400/30 blur-3xl" />

      <div className="relative rounded-[2.4rem] border border-white/15 bg-white/5 p-2.5 shadow-2xl backdrop-blur">
        <div className="overflow-hidden rounded-[2rem] bg-[#efeae2]">
          <div className="flex items-center gap-3 bg-[#075e54] px-4 pb-3 pt-4 text-white">
            <span className="grid size-9 place-items-center rounded-full bg-white/15 text-sm font-semibold">LR</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-tight">Lakeview Residency</p>
              <p className="text-[11px] text-white/70">typing…</p>
            </div>
            <WhatsAppLogo className="size-5 [&_path]:fill-white" />
          </div>

          <div className="space-y-2.5 px-3 py-4 text-[13px] leading-snug">
            <Guest time="9:41 pm">Hi! Do you have a room for 2 adults this Saturday?</Guest>
            <Bot time="9:41 pm">
              Namaste! 🙏 Yes, our Deluxe Lake View room is available on Saturday. It has a king bed, balcony and
              breakfast for two is included.
            </Bot>
            <Guest time="9:42 pm">Kya parking free hai? Aur check-in kab se?</Guest>
            <Bot time="9:42 pm">
              Haan ji, parking bilkul free hai 🚗 Check-in 1 baje se hai. Shall I ask our front desk to confirm your
              booking?
            </Bot>
            <Guest time="9:42 pm">Yes please 👍</Guest>
          </div>
        </div>
      </div>

      <div className="absolute -left-6 top-24 hidden animate-float rounded-2xl border border-white/10 bg-white/95 p-3 pr-4 shadow-lift backdrop-blur sm:block md:-left-14">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xl bg-teal-100 text-teal-700">
            <UserPlus className="size-4" />
          </span>
          <div>
            <p className="text-xs font-semibold text-slate-900">New lead captured</p>
            <p className="text-[11px] text-slate-500">2 adults · Saturday · Deluxe</p>
          </div>
        </div>
      </div>

      <div
        className="absolute -right-4 bottom-16 hidden animate-float rounded-2xl border border-white/10 bg-white/95 p-3 pr-4 shadow-lift backdrop-blur sm:block md:-right-12"
        style={{ animationDelay: "1.5s" }}
      >
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xl bg-amber-100 text-amber-700">
            <Hand className="size-4" />
          </span>
          <div>
            <p className="text-xs font-semibold text-slate-900">Handed to front desk</p>
            <p className="text-[11px] text-slate-500">Guest wants to book</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Guest({ children, time }: { children: React.ReactNode; time: string }) {
  return (
    <div className="ml-auto w-fit max-w-[80%] rounded-xl rounded-tr-sm bg-[#d9fdd3] px-3 py-2 text-slate-900 shadow-sm">
      {children}
      <span className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-slate-500">
        {time}
        <CheckCheck className="size-3 text-sky-500" />
      </span>
    </div>
  );
}

function Bot({ children, time }: { children: React.ReactNode; time: string }) {
  return (
    <div className="w-fit max-w-[85%] rounded-xl rounded-tl-sm bg-white px-3 py-2 text-slate-900 shadow-sm">
      {children}
      <span className="mt-0.5 block text-right text-[10px] text-slate-500">{time}</span>
    </div>
  );
}
