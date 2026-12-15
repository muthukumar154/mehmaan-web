import type { Metadata } from "next";
import { LoginForm } from "@/app/login/login-form";
import { BRAND } from "@retail/brand";
import { BrandMark } from "@retail/components/brand-mark";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex min-h-full items-center justify-center bg-canvas p-6">
      <LoginForm
        home="/inbox"
        brand={<BrandMark />}
        title={`Sign in to ${BRAND.name}`}
        subtitle="Your shop's customer chats, in one inbox."
        footer={null}
      />
    </main>
  );
}
