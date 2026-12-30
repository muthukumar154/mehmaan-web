import { Bot, Building, Inbox } from "lucide-react";
import type { Metadata } from "next";
import { LoginForm } from "@/app/login/login-form";
import { SignInLayout } from "@/components/shell/sign-in-layout";
import { BRAND } from "@realty/brand";
import { BrandMark } from "@realty/components/brand-mark";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <SignInLayout
      logo={
        <div className="relative text-lg">
          <BrandMark />
        </div>
      }
      eyebrow="Your AI property assistant"
      headline="Every property enquiry,"
      highlight="answered and in one place."
      points={[
        { icon: Inbox, title: "Live inbox", body: "WhatsApp, Instagram and website enquiries as they happen." },
        { icon: Building, title: "AI that knows your listings", body: "Answers price, area and availability from your own list." },
        { icon: Bot, title: "Leads, ready to call", body: "Budget, area and timeline collected before your team calls." },
      ]}
      owner={BRAND.name}
    >
      <LoginForm
        home="/listings"
        brand={<BrandMark />}
        title={`Sign in to ${BRAND.name}`}
        subtitle="Your property enquiries, in one inbox."
        footer={null}
      />
    </SignInLayout>
  );
}
