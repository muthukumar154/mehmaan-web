"use client";

import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { API_URL } from "@/lib/config";

/** The demo request form; submissions land in the platform admin console. */
export function DemoForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(
      [...form.entries()].map(([key, value]) => [key, String(value).trim()]).filter(([, value]) => value !== ""),
    );
    setState("sending");
    setError(null);
    try {
      const response = await fetch(`${API_URL}/api/public/demo-requests`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message ?? "Couldn't send the form. Please try again.");
      }
      setState("sent");
    } catch (submitError) {
      setError((submitError as Error).message);
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl bg-white p-10 text-center shadow-lift">
        <span className="grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-600">
          <CheckCircle2 className="size-7" />
        </span>
        <p className="mt-4 text-lg font-semibold text-slate-900">Thank you!</p>
        <p className="mt-1 max-w-xs text-sm text-slate-500">
          We&apos;ve got your details and will reach out to set up your demo.
        </p>
      </div>
    );
  }

  const input =
    "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100";

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-3xl bg-white p-6 shadow-lift sm:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="text-sm font-medium text-slate-700">Your name</span>
          <input name="name" required minLength={2} className={input} autoComplete="name" />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium text-slate-700">Work email</span>
          <input name="email" type="email" required className={input} autoComplete="email" />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium text-slate-700">Hotel name</span>
          <input name="hotelName" required minLength={2} className={input} autoComplete="organization" />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium text-slate-700">Phone / WhatsApp</span>
          <input name="phone" className={input} autoComplete="tel" />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium text-slate-700">City</span>
          <input name="city" className={input} autoComplete="address-level2" />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium text-slate-700">Number of rooms</span>
          <input name="rooms" type="number" min={1} max={5000} className={input} />
        </label>
      </div>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-slate-700">Anything we should know? (optional)</span>
        <textarea name="message" rows={3} className={`${input} h-auto py-2.5`} />
      </label>
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {error ? (
        <p role="alert" className="text-sm text-rose-600">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={state === "sending"}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white shadow-lift transition hover:opacity-95 disabled:opacity-60"
      >
        {state === "sending" ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        Request my demo
      </button>
      <p className="text-center text-xs text-slate-400">We&apos;ll only use your details to contact you about Mehmaan AI.</p>
    </form>
  );
}
