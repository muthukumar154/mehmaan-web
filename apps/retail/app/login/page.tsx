import { Bot, Hand, Inbox } from "lucide-react";
import type { Metadata } from "next";
import { LoginForm } from "@/app/login/login-form";
import { SignInLayout } from "@/components/shell/sign-in-layout";
import { BRAND } from "@retail/brand";
import { BrandMark } from "@retail/components/brand-mark";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <SignInLayout
      logo={
        <div className="relative text-lg">
          <BrandMark />
        </div>
      }
      eyebrow="Your AI shop assistant"
      headline="Every customer chat,"
      highlight="answered and in one place."
      points={[
        { icon: Inbox, title: "Live inbox", body: "WhatsApp, Instagram and website chats as they happen." },
        { icon: Bot, title: "AI that knows your products", body: "Answers price, size and stock from your own list." },
        { icon: Hand, title: "You're always in control", body: "Take over any chat, then hand it back." },
      ]}
      owner={BRAND.name}
    >
      <LoginForm
        home="/inbox"
        brand={<BrandMark />}
        title={`Sign in to ${BRAND.name}`}
        subtitle="Your shop's customer chats, in one inbox."
        footer={null}
      />
    </SignInLayout>
  );
}
