"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#product", label: "For your team" },
  { href: "#faq", label: "FAQ" },
];

/** Transparent over the dark hero, frosted white once the page scrolls. */
export function MarketingHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const light = scrolled || open;

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        light ? "border-b border-slate-200/70 bg-white/85 shadow-sm backdrop-blur-xl" : "bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG */}
          <img src="/brand/icon.svg" alt="" className="size-8 rounded-lg" />
          <span className={cn("text-[17px] font-semibold tracking-tight", light ? "text-[#1E1B4B]" : "text-white")}>
            Mehmaan AI
          </span>
        </Link>
        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={cn(
                "text-sm font-medium transition",
                light ? "text-slate-600 hover:text-slate-900" : "text-indigo-100/80 hover:text-white",
              )}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-3 md:flex">
          <Link
            href="/login"
            className={cn("text-sm font-medium", light ? "text-slate-700 hover:text-slate-900" : "text-white/90 hover:text-white")}
          >
            Sign in
          </Link>
          <a
            href="#demo"
            className={cn(
              "inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold transition",
              light ? "bg-brand text-white shadow-lift hover:opacity-95" : "bg-white text-[#1E1B4B] hover:bg-indigo-50",
            )}
          >
            Book a demo
          </a>
        </div>
        <button
          aria-label={open ? "Close menu" : "Open menu"}
          className={cn("ml-auto grid size-10 place-items-center rounded-lg md:hidden", light ? "text-slate-800" : "text-white")}
          onClick={() => setOpen(!open)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open ? (
        <div className="border-t border-slate-200/70 bg-white px-4 pb-5 md:hidden">
          <nav className="flex flex-col py-2">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="grid grid-cols-2 gap-2">
            <Link href="/login" className="flex h-11 items-center justify-center rounded-xl border text-sm font-medium">
              Sign in
            </Link>
            <a
              href="#demo"
              onClick={() => setOpen(false)}
              className="flex h-11 items-center justify-center rounded-xl bg-brand text-sm font-semibold text-white"
            >
              Book a demo
            </a>
          </div>
        </div>
      ) : null}
    </header>
  );
}
