import {
  ArrowRight,
  BookOpen,
  Bot,
  CircleHelp,
  Clock,
  Globe,
  Hand,
  Inbox,
  Languages,
  MessageCircleQuestion,
  Plug,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import { InstagramLogo, WhatsAppLogo } from "@/components/brand/channel-logos";
import { DemoForm } from "@/components/marketing/demo-form";
import { HeroMockup } from "@/components/marketing/hero-mockup";
import { InboxPreview } from "@/components/marketing/inbox-preview";

export const metadata: Metadata = {
  title: { absolute: "Mehmaan AI · The AI front desk for hotels" },
  description:
    "Mehmaan AI answers your hotel's guests on WhatsApp, Instagram and your website, captures booking leads and hands over to your team when it matters.",
};

const FEATURES: Array<{ icon: LucideIcon; title: string; body: string; className?: string }> = [
  {
    icon: BookOpen,
    title: "Answers from your hotel's own information",
    body: "Rooms, rates, policies, dining, directions. The assistant answers only from what you've taught it, so guests get accurate replies, not guesses.",
    className: "lg:col-span-2",
  },
  {
    icon: Hand,
    title: "Hands over when it matters",
    body: "Complaints, special requests or a guest asking for a person: the bot pauses and your team takes over in one click.",
  },
  {
    icon: Inbox,
    title: "One live inbox for your team",
    body: "WhatsApp, Instagram and website chats side by side, updating in real time. Assign, reply and hand back to the bot.",
  },
  {
    icon: UserPlus,
    title: "Every enquiry becomes a lead",
    body: "Guests asking about dates, rooms and prices are captured automatically, so no booking enquiry slips through at 2 am.",
    className: "lg:col-span-2",
  },
  {
    icon: Languages,
    title: "English, Hindi & Hinglish",
    body: "Guests write the way they talk. The assistant replies naturally in their language.",
  },
  {
    icon: MessageCircleQuestion,
    title: "Gets smarter every day",
    body: "Questions it couldn't answer are collected for you. Answer once, and it knows from then on.",
  },
  {
    icon: ShieldCheck,
    title: "Respects the rules",
    body: "Follows WhatsApp's 24-hour messaging window and opt-outs, and keeps your access tokens encrypted.",
    className: "sm:col-span-2 lg:col-span-4",
  },
];

const STEPS = [
  {
    icon: BookOpen,
    title: "Teach it your hotel",
    body: "Add your rooms, policies, dining and FAQs in plain language, or let us set it up from your website and brochure.",
  },
  {
    icon: Plug,
    title: "Connect your channels",
    body: "Link your WhatsApp Business number and Instagram account, and add one line of code for website chat.",
  },
  {
    icon: Zap,
    title: "Go live",
    body: "Your assistant starts answering guests around the clock. Your team watches, steps in and teaches it more.",
  },
];

const FAQS = [
  {
    q: "Will the AI make things up?",
    a: "The assistant answers from your knowledge base. If it doesn't know, it says so and hands the guest to your team, and the question shows up for you to answer.",
  },
  {
    q: "Can my staff take over a conversation?",
    a: "Yes. Any conversation can be taken over from the inbox. The bot pauses while your team replies and resumes when you hand it back.",
  },
  {
    q: "Which channels are supported?",
    a: "WhatsApp (through the official WhatsApp Business Platform), Instagram Direct Messages and a chat widget for your own website.",
  },
  {
    q: "Which languages does it speak?",
    a: "English, Hindi and Hinglish today. It replies in the language the guest writes in.",
  },
  {
    q: "Do I need technical skills?",
    a: "No. You manage everything from the dashboard, and the website widget is a single line you paste into your site.",
  },
  {
    q: "Can it take bookings?",
    a: "It captures booking enquiries as leads with the details the guest shared, so your team can confirm availability and close the booking.",
  },
];

export default function LandingPage() {
  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-night text-white">
        <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-4 pb-24 pt-32 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pb-32 lg:pt-40">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-indigo-100 backdrop-blur">
              <Sparkles className="size-3.5 text-teal-300" />
              The AI front desk for hotels
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              Every guest message, <span className="text-gradient-light">answered in seconds.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-indigo-100/75">
              Mehmaan AI replies to your guests on WhatsApp, Instagram and your website using your hotel&apos;s own
              information, day and night. It captures booking enquiries and hands over to your team the moment a
              person is needed.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a
                href="#demo"
                className="group inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-[#1E1B4B] shadow-lift transition hover:bg-indigo-50"
              >
                Book a free demo
                <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </a>
              <a
                href="#how"
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 px-6 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                See how it works
              </a>
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-indigo-100/70">
              {[
                { icon: Clock, text: "Replies 24/7" },
                { icon: Languages, text: "English · Hindi · Hinglish" },
                { icon: Hand, text: "Human takeover anytime" },
              ].map((item) => (
                <li key={item.text} className="flex items-center gap-2">
                  <item.icon className="size-4 text-teal-300" />
                  {item.text}
                </li>
              ))}
            </ul>
          </div>
          <HeroMockup />
        </div>
      </section>

      {/* ── Channels ─────────────────────────────────────────────────── */}
      <section className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-4 py-10 sm:flex-row sm:justify-between sm:px-8">
          <p className="text-sm font-medium text-slate-500">Meet guests where they already are</p>
          <div className="flex flex-wrap items-center justify-center gap-8">
            <span className="flex items-center gap-2.5 text-lg font-semibold text-slate-800">
              <WhatsAppLogo className="size-7" /> WhatsApp
            </span>
            <span className="flex items-center gap-2.5 text-lg font-semibold text-slate-800">
              <InstagramLogo className="size-7" /> Instagram
            </span>
            <span className="flex items-center gap-2.5 text-lg font-semibold text-slate-800">
              <Globe className="size-7 text-sky-500" /> Website chat
            </span>
          </div>
        </div>
      </section>

      {/* ── Features ─────────────────────────────────────────────────── */}
      <section id="features" className="scroll-mt-20 bg-canvas py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <SectionHeading
            eyebrow="Features"
            title="A receptionist that never sleeps, and knows when to call you"
            body="Everything you need to answer guests instantly without losing the personal touch."
          />
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature, index) => (
              <article
                key={feature.title}
                className={`group relative overflow-hidden rounded-3xl border border-slate-200/70 bg-white p-7 shadow-soft transition hover:-translate-y-1 hover:shadow-lift ${feature.className ?? ""}`}
              >
                <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-gradient-to-br from-indigo-500/10 to-teal-400/10 blur-2xl transition group-hover:scale-125" />
                <span
                  className={`relative grid size-11 place-items-center rounded-2xl ${index % 2 ? "bg-teal-50 text-teal-600" : "bg-indigo-50 text-indigo-600"}`}
                >
                  <feature.icon className="size-5" />
                </span>
                <h3 className="relative mt-5 text-lg font-semibold tracking-tight text-slate-900">{feature.title}</h3>
                <p className="relative mt-2 text-sm leading-relaxed text-slate-500">{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────── */}
      <section id="how" className="scroll-mt-20 bg-white py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <SectionHeading eyebrow="How it works" title="Live in three simple steps" />
          <div className="relative mt-16 grid gap-6 md:grid-cols-3">
            <div className="pointer-events-none absolute left-[16%] right-[16%] top-8 hidden h-px bg-gradient-to-r from-indigo-200 via-violet-200 to-teal-200 md:block" />
            {STEPS.map((step, index) => (
              <div key={step.title} className="relative text-center">
                <span className="relative mx-auto grid size-16 place-items-center rounded-2xl bg-brand text-white shadow-lift">
                  <step.icon className="size-6" />
                  <span className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-white text-xs font-bold text-indigo-700 ring-2 ring-indigo-100">
                    {index + 1}
                  </span>
                </span>
                <h3 className="mt-6 text-lg font-semibold text-slate-900">{step.title}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-500">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Product ──────────────────────────────────────────────────── */}
      <section id="product" className="relative scroll-mt-20 overflow-hidden bg-night py-24 text-white">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-50" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-8 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-300">For your team</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Your whole front desk, <span className="text-gradient-light">in one screen.</span>
            </h2>
            <p className="mt-4 text-indigo-100/70">
              See every conversation as it happens. The bot handles the routine questions; your team steps in for the
              ones that need a human touch.
            </p>
            <ul className="mt-8 space-y-4">
              {[
                { icon: Inbox, title: "Live inbox", body: "New messages appear instantly, no refresh needed." },
                { icon: Bot, title: "Bot + human, together", body: "Take over a chat, then hand it back with one click." },
                { icon: CircleHelp, title: "Guest questions", body: "See what guests ask that the bot can't answer yet." },
              ].map((item) => (
                <li key={item.title} className="flex gap-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/10">
                    <item.icon className="size-5 text-teal-300" />
                  </span>
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-indigo-100/60">{item.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <InboxPreview />
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────── */}
      <section id="faq" className="scroll-mt-20 bg-canvas py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-8">
          <SectionHeading eyebrow="FAQ" title="Questions hoteliers ask us" />
          <div className="mt-12 space-y-3">
            {FAQS.map((faq) => (
              <details
                key={faq.q}
                className="group rounded-2xl border border-slate-200/70 bg-white px-6 py-5 shadow-soft open:shadow-lift"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-slate-900">
                  {faq.q}
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500 transition group-open:rotate-45 group-open:bg-indigo-100 group-open:text-indigo-700">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-500">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Demo ─────────────────────────────────────────────────────── */}
      <section id="demo" className="relative scroll-mt-20 overflow-hidden bg-brand py-24 text-white">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-8 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">See Mehmaan AI with your own hotel</h2>
            <p className="mt-5 max-w-lg text-lg text-indigo-100/80">
              Tell us a little about your property. We&apos;ll set up a demo assistant with your hotel&apos;s details
              and show you how it answers your guests.
            </p>
            <ul className="mt-8 space-y-3 text-indigo-50">
              {[
                "A walkthrough tailored to your hotel",
                "Works with WhatsApp, Instagram and your website",
                "No commitment",
              ].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <span className="grid size-6 place-items-center rounded-full bg-white/15">✓</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <DemoForm />
        </div>
      </section>
    </>
  );
}

function SectionHeading({ eyebrow, title, body }: { eyebrow: string; title: string; body?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#1E1B4B] sm:text-4xl">{title}</h2>
      {body ? <p className="mt-4 text-slate-500">{body}</p> : null}
    </div>
  );
}

