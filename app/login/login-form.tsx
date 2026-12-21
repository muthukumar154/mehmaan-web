"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { copy } from "@/lib/copy";

interface LoginFormProps {
  /** Where a signed-in user lands. */
  home?: string;
  brand?: ReactNode;
  title?: string;
  subtitle?: string;
  footer?: ReactNode;
}

/** Shared by every web app; the defaults are the hotel product's. */
export function LoginForm({
  home = "/overview",
  brand = <Logo className="h-9" />,
  title = copy.login.title,
  subtitle = copy.login.subtitle,
  footer = <DemoLink />,
}: LoginFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    const { error: signInError } = await authClient.signIn.email({
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    });
    setPending(false);
    if (signInError) {
      setError(signInError.status === 401 ? copy.login.failed : (signInError.message ?? copy.login.failed));
      return;
    }
    router.replace(home);
  }

  return (
    <form
      onSubmit={onSubmit}
      className="w-full max-w-md animate-rise space-y-7 rounded-3xl border border-slate-200/70 bg-white p-8 shadow-lift sm:p-10"
    >
      <div className="space-y-5">
        {brand}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1E1B4B]">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>
      </div>
      <div className="space-y-4">
        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
          <span>{copy.login.email}</span>
          <input name="email" type="email" autoComplete="email" required autoFocus className="field h-11" />
        </label>
        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
          <span>{copy.login.password}</span>
          <input name="password" type="password" autoComplete="current-password" required className="field h-11" />
        </label>
      </div>
      {error ? (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="h-11 w-full bg-brand text-sm shadow-lift" disabled={pending}>
        {pending ? copy.login.submitting : copy.login.submit}
      </Button>
      {footer}
    </form>
  );
}

function DemoLink() {
  return (
    <p className="text-center text-xs text-slate-500">
      New to Mehmaan AI?{" "}
      <Link href="/#demo" className="font-medium text-indigo-600 hover:underline">
        Book a demo
      </Link>
    </p>
  );
}
