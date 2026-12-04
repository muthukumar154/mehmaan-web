import Link from "next/link";
import { MarketingHeader } from "@/components/marketing/header";

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-full bg-white">
      <MarketingHeader />
      <main>{children}</main>
      <footer className="bg-[#0b0a24] text-indigo-100/70">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element -- static SVG */}
            <img src="/brand/icon.svg" alt="" className="size-10 rounded-xl" />
            <p className="mt-4 text-lg font-semibold text-white">Mehmaan AI</p>
            <p className="mt-2 max-w-sm text-sm">
              The AI guest assistant for hotels on WhatsApp, Instagram and the web.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Product</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><a href="#features" className="hover:text-white">Features</a></li>
              <li><a href="#how" className="hover:text-white">How it works</a></li>
              <li><a href="#faq" className="hover:text-white">FAQ</a></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Get started</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><a href="#demo" className="hover:text-white">Book a demo</a></li>
              <li><Link href="/login" className="hover:text-white">Sign in</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <p className="mx-auto max-w-7xl px-4 py-5 text-xs sm:px-8">
            © Mehmaan AI. Conversations shown on this page are illustrative.
          </p>
        </div>
      </footer>
    </div>
  );
}
