import { Bot, Hand, Inbox, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-night p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top_left,black_30%,transparent_70%)]" />
        <Link href="/" className="relative flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG */}
          <img src="/brand/icon.svg" alt="" className="size-9 rounded-xl" />
          <span className="text-lg font-semibold tracking-tight">Mehmaan AI</span>
        </Link>
        <div className="relative my-auto max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-indigo-100">
            <Sparkles className="size-3.5 text-teal-300" />
            Your AI front desk
          </span>
          <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-tight">
            Every guest conversation, <span className="text-gradient-light">in one place.</span>
          </h1>
          <ul className="mt-10 space-y-5">
            {[
              { icon: Inbox, title: "Live inbox", body: "WhatsApp, Instagram and website chats as they happen." },
              { icon: Bot, title: "AI that knows your hotel", body: "Answers guests from your own knowledge base." },
              { icon: Hand, title: "You're always in control", body: "Take over any chat, then hand it back." },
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
        <p className="relative text-xs text-indigo-100/40">© Mehmaan AI</p>
      </section>

      <section className="flex items-center justify-center bg-canvas p-6 sm:p-12">
        <LoginForm />
      </section>
    </main>
  );
}
