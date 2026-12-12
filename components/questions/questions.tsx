"use client";

import { Check, CircleHelp, History, Lightbulb, Loader2, Pencil, RotateCcw, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { canManage, EmptyState, PageBody, PageHeader, Panel, Pill } from "@/components/shell/page";
import { useHotel } from "@/components/shell/hotel-context";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { shortTime } from "@/lib/format";
import { useGapActions, useGaps, type Gap } from "@/lib/workspace";
import { cn } from "@/lib/utils";

type Tab = "open" | "answered" | "dismissed";
const TABS: Array<{ key: Tab; label: string }> = [
  { key: "open", label: "Needs an answer" },
  { key: "answered", label: "Answered" },
  { key: "dismissed", label: "Dismissed" },
];

export function Questions() {
  const { hotel } = useHotel();
  const [tab, setTab] = useState<Tab>("open");
  // A deep link from the overview opens one question's answer box.
  const [focusId] = useState(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("answer"),
  );
  const { data, isPending } = useGaps(hotel.slug, tab);
  const editable = canManage(hotel.role);

  return (
    <PageBody>
      <PageHeader
        title="Guest questions"
        description="Questions your assistant couldn't answer from the knowledge base. Answer one and it goes straight into the knowledge base, so the bot can answer it next time."
      />

      <div className="relative overflow-hidden rounded-2xl bg-night p-6 text-white shadow-lift">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="grid size-11 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15">
            <Lightbulb className="size-5 text-teal-300" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium">Every answer makes the assistant smarter</p>
            <p className="text-sm text-indigo-100/70">
              Questions asked by several guests are grouped, so the most common gaps rise to the top.
            </p>
          </div>
        </div>
      </div>

      <div className="flex gap-1 rounded-xl bg-slate-200/60 p-1 sm:w-fit">
        {TABS.map((option) => (
          <button
            key={option.key}
            onClick={() => setTab(option.key)}
            className={cn(
              "flex-1 rounded-lg px-4 py-1.5 text-sm font-medium transition sm:flex-none",
              tab === option.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : data?.gaps.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[...data.gaps]
            .sort((a, b) => b.occurrences - a.occurrences)
            .map((gap) => (
              <GapCard
                key={gap.id}
                slug={hotel.slug}
                gap={gap}
                editable={editable && tab !== "dismissed"}
                autoFocus={gap.id === focusId}
              />
            ))}
        </div>
      ) : (
        <Panel>
          <EmptyState
            icon={tab === "open" ? Sparkles : CircleHelp}
            title={tab === "open" ? "Your assistant is answering everything" : "Nothing here yet"}
            description={
              tab === "open" ? "New unanswered guest questions will appear here automatically." : undefined
            }
          />
        </Panel>
      )}
    </PageBody>
  );
}

function GapCard({
  slug,
  gap,
  editable,
  autoFocus,
}: {
  slug: string;
  gap: Gap;
  editable: boolean;
  autoFocus: boolean;
}) {
  const answered = gap.status === "answered";
  const [open, setOpen] = useState(autoFocus);
  // A reopened question keeps its last answer as a draft to improve.
  const [answer, setAnswer] = useState(gap.answer ?? "");
  const { answer: save, edit, dismiss } = useGapActions(slug);
  const mutation = answered ? edit : save;
  const unchanged = answered && answer.trim() === (gap.answer ?? "").trim();

  return (
    <article
      className={cn(
        "flex flex-col rounded-2xl border bg-white p-5 shadow-soft transition",
        autoFocus ? "border-indigo-300 ring-4 ring-indigo-100" : "border-slate-200/70",
      )}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-600">
          <CircleHelp className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-snug text-slate-900">“{gap.question}”</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Pill tone={gap.occurrences > 2 ? "rose" : "slate"}>
              Asked {gap.occurrences} time{gap.occurrences === 1 ? "" : "s"}
            </Pill>
            <span>Last asked {shortTime(gap.lastAskedAt)}</span>
            {answered ? (
              <Pill tone="emerald">
                <Check className="size-3" />
                In knowledge base
              </Pill>
            ) : null}
            {!answered && gap.reaskedAt ? (
              <Pill tone="amber">
                <RotateCcw className="size-3" />
                Asked again after answering
              </Pill>
            ) : !answered && gap.answer ? (
              <Pill tone="slate">
                <History className="size-3" />
                Answer removed · draft kept
              </Pill>
            ) : null}
          </div>
        </div>
      </div>

      {gap.answer && !open ? (
        <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
          <p className="mb-1 text-xs font-medium text-slate-500">
            {answered ? "Published answer" : gap.reaskedAt ? "Current answer (still live)" : "Draft"}
            {gap.answeredAt ? ` · ${shortTime(gap.answeredAt)}` : ""}
          </p>
          <p className="line-clamp-4 whitespace-pre-wrap">{gap.answer}</p>
        </div>
      ) : null}

      {editable ? (
        open ? (
          <div className="mt-4 space-y-3">
            <textarea
              autoFocus={autoFocus}
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              rows={3}
              placeholder="Write the answer the bot should give…"
              className="field"
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setOpen(false);
                  setAnswer(gap.answer ?? "");
                }}
              >
                Cancel
              </Button>
              <Button
                disabled={answer.trim().length < 5 || unchanged || mutation.isPending}
                onClick={() =>
                  mutation.mutate(
                    { id: gap.id, answer },
                    {
                      onSuccess: () => {
                        toast.success(
                          answered ? "Answer updated · live in a few seconds" : "Added to the knowledge base",
                        );
                        setOpen(false);
                      },
                      onError: (error) => toast.error(error.message),
                    },
                  )
                }
              >
                {mutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                {answered ? "Publish new answer" : "Save answer"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
            {answered ? (
              <Button variant="outline" onClick={() => setOpen(true)} className="flex-1">
                <Pencil className="size-4" />
                Edit answer
              </Button>
            ) : (
              <Button onClick={() => setOpen(true)} className="flex-1">
                <Sparkles className="size-4" />
                {gap.answer ? "Improve answer" : "Answer"}
              </Button>
            )}
            {answered ? null : (
              <Button
                variant="outline"
                disabled={dismiss.isPending}
                onClick={() =>
                  dismiss.mutate(gap.id, {
                    onSuccess: () => toast("Dismissed"),
                    onError: (error) => toast.error(error.message),
                  })
                }
              >
                <X className="size-4" />
                Dismiss
              </Button>
            )}
          </div>
        )
      ) : null}
    </article>
  );
}
