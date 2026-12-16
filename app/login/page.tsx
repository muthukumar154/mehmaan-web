import { Bot, Hand, Inbox } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SignInLayout } from "@/components/shell/sign-in-layout";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <SignInLayout
      logo={
        <Link href="/" className="relative flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG */}
          <img src="/brand/icon.svg" alt="" className="size-9 rounded-xl" />
          <span className="text-lg font-semibold tracking-tight">Mehmaan AI</span>
        </Link>
      }
      eyebrow="Your AI front desk"
      headline="Every guest conversation,"
      highlight="in one place."
      points={[
        { icon: Inbox, title: "Live inbox", body: "WhatsApp, Instagram and website chats as they happen." },
        { icon: Bot, title: "AI that knows your hotel", body: "Answers guests from your own knowledge base." },
        { icon: Hand, title: "You're always in control", body: "Take over any chat, then hand it back." },
      ]}
      owner="Mehmaan AI"
    >
      <LoginForm />
    </SignInLayout>
  );
}
