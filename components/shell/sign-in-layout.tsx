import { Sparkles, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface SignInLayoutProps {
  logo: ReactNode;
  eyebrow: string;
  headline: string;
  /** The end of the headline, in the brand gradient. */
  highlight: string;
  points: Array<{ icon: LucideIcon; title: string; body: string }>;
  owner: string;
  /** The sign-in form. */
  children: ReactNode;
}

/** Shared by the hotel and shop apps, so both sign-in pages look the same. */
export function SignInLayout({ logo, eyebrow, headline, highlight, points, owner, children }: SignInLayoutProps) {
  return (
    <main className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-night p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top_left,black_30%,transparent_70%)]" />
        {logo}
        <div className="relative my-auto max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-indigo-100">
            <Sparkles className="size-3.5 text-teal-300" />
            {eyebrow}
          </span>
          <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-tight">
            {headline} <span className="text-gradient-light">{highlight}</span>
          </h1>
          <ul className="mt-10 space-y-5">
            {points.map((item) => (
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
        <p className="relative text-xs text-indigo-100/40">© {owner}</p>
      </section>

      <section className="flex items-center justify-center bg-canvas p-6 sm:p-12">
        {children}
      </section>
    </main>
  );
}
