"use client";

import { BookOpen, CalendarCheck, Lock, MessageCircleHeart, Siren, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Panel, Pill } from "@/components/shell/page";
import { Switch } from "@/components/ui/switch";
import { useConfigActions, type AgentConfig, type AgentId, type AgentPatch } from "@/lib/admin";
import { cn } from "@/lib/utils";
import { WelcomePanel } from "@/components/welcome/welcome-panel";
import { Field, SaveBar, ToggleRow } from "../form";

/** Ranges mirror the API's validation (agent-config.ts). */
const CALLS = { min: 2, max: 4 };
const FLOOR = { min: 0.1, max: 0.9 };
const TOKENS = { min: 100, max: 1000 };
const MAX_INSTRUCTIONS = 1000;

const SPECIALISTS: Array<{ id: AgentId; name: string; icon: LucideIcon; job: string; lockedWhy?: string }> = [
  {
    id: "info",
    name: "Info",
    icon: BookOpen,
    job: "Hotel facts: rooms, dining, amenities, policies, location. Strictly grounded in the knowledge base.",
    lockedWhy: "Always on: it answers anything a disabled agent would have.",
  },
  {
    id: "booking",
    name: "Booking",
    icon: CalendarCheck,
    job: "Collects stay details, captures the enquiry, quotes from the provider, changes or cancels the guest's own enquiry.",
  },
  {
    id: "escalation",
    name: "Escalation",
    icon: Siren,
    job: "Complaints, refunds, legal issues and requests for a person. Hands off to staff with a summary.",
    lockedWhy: "Always on: complaints must always reach a person.",
  },
  {
    id: "smalltalk",
    name: "Small talk",
    icon: MessageCircleHeart,
    job: "Greetings, thanks and off-topic chat, steered back to the stay.",
  },
];

type Draft = {
  orchestrator: boolean;
  maxModelCalls: number;
  confidenceFloor: number;
  verifyAnswers: boolean;
  specialists: Record<AgentId, { enabled: boolean; instructions: string; maxTokens: number }>;
};

function toDraft(agent: AgentConfig): Draft {
  return {
    orchestrator: agent.orchestrator,
    maxModelCalls: agent.maxModelCalls,
    confidenceFloor: agent.confidenceFloor,
    verifyAnswers: agent.verifyAnswers,
    specialists: Object.fromEntries(
      SPECIALISTS.map(({ id }) => [
        id,
        {
          enabled: agent.specialists[id].enabled,
          instructions: agent.specialists[id].instructions ?? "",
          maxTokens: agent.specialists[id].maxTokens,
        },
      ]),
    ) as Draft["specialists"],
  };
}

/** Only what changed is sent, so a save never overwrites a field nobody touched. */
function diff(before: Draft, after: Draft): AgentPatch {
  const patch: AgentPatch = {};
  if (before.orchestrator !== after.orchestrator) patch.orchestrator = after.orchestrator;
  if (before.maxModelCalls !== after.maxModelCalls) patch.maxModelCalls = after.maxModelCalls;
  if (before.confidenceFloor !== after.confidenceFloor) patch.confidenceFloor = after.confidenceFloor;
  if (before.verifyAnswers !== after.verifyAnswers) patch.verifyAnswers = after.verifyAnswers;
  for (const { id, lockedWhy } of SPECIALISTS) {
    const a = before.specialists[id];
    const b = after.specialists[id];
    const change: NonNullable<AgentPatch["specialists"]>[AgentId] = {};
    if (!lockedWhy && a.enabled !== b.enabled) change.enabled = b.enabled;
    if (a.instructions !== b.instructions) change.instructions = b.instructions.trim() || null;
    if (a.maxTokens !== b.maxTokens) change.maxTokens = b.maxTokens;
    if (Object.keys(change).length) patch.specialists = { ...patch.specialists, [id]: change };
  }
  return patch;
}

export function AgentTab({ slug, agent }: { slug: string; agent: AgentConfig }) {
  const { agent: save } = useConfigActions(slug);
  const initial = toDraft(agent);
  const [draft, setDraft] = useState(initial);
  const patch = diff(initial, draft);
  const dirty = Object.keys(patch).length > 0;
  const tokensValid = SPECIALISTS.every(
    ({ id }) => draft.specialists[id].maxTokens >= TOKENS.min && draft.specialists[id].maxTokens <= TOKENS.max,
  );

  function submit() {
    save.mutate(patch, {
      onSuccess: () => toast.success("Agent settings saved"),
      onError: (error) => toast.error(error.message),
    });
  }

  function setSpecialist(id: AgentId, change: Partial<Draft["specialists"][AgentId]>) {
    setDraft({ ...draft, specialists: { ...draft.specialists, [id]: { ...draft.specialists[id], ...change } } });
  }

  return (
    <div className="space-y-6">
      <WelcomePanel slug={slug} editable />
      <Panel title="Routing" description="How guest messages are answered for this hotel, on every channel.">
        <div className="divide-y divide-slate-100">
          <ToggleRow
            title="Specialist agents"
            description="Route each message to a focused agent (and a second one for mixed questions). Off = the single assistant prompt."
            checked={draft.orchestrator}
            onChange={(orchestrator) => setDraft({ ...draft, orchestrator })}
            badge={draft.orchestrator ? <Pill tone="violet">On</Pill> : <Pill>Single assistant</Pill>}
          />
          <div className={cn("grid gap-5 p-4 sm:grid-cols-2", !draft.orchestrator && "opacity-60")}>
            <Field
              label={`Model calls per message: ${draft.maxModelCalls}`}
              hint="Router + up to two agents, repairs included. Fewer is cheaper and faster; a mixed question needs 2+."
            >
              <input
                type="range"
                min={CALLS.min}
                max={CALLS.max}
                step={1}
                value={draft.maxModelCalls}
                onChange={(event) => setDraft({ ...draft, maxModelCalls: Number(event.target.value) })}
                className="w-full accent-indigo-600"
              />
            </Field>
            <Field
              label={`Knowledge-gap threshold: ${draft.confidenceFloor.toFixed(2)}`}
              hint="A handoff below this confidence is logged as an unanswered question for the hotel to fill in."
            >
              <input
                type="range"
                min={FLOOR.min}
                max={FLOOR.max}
                step={0.05}
                value={draft.confidenceFloor}
                onChange={(event) => setDraft({ ...draft, confidenceFloor: Number(event.target.value) })}
                className="w-full accent-indigo-600"
              />
            </Field>
          </div>
          <div className={cn(!draft.orchestrator && "opacity-60")}>
            <ToggleRow
              title="Check knowledge answers"
              description="Before sending, a second look confirms that times, prices and facts in a knowledge answer come from the hotel's material; anything unsupported is removed and logged as a gap. Adds one model call when the answer has numbers or new wording, and is skipped when the call budget is used up."
              checked={draft.verifyAnswers}
              onChange={(verifyAnswers) => setDraft({ ...draft, verifyAnswers })}
              badge={draft.verifyAnswers ? <Pill tone="violet">On</Pill> : <Pill>Off</Pill>}
            />
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        {SPECIALISTS.map(({ id, name, icon: Icon, job, lockedWhy }) => {
          const value = draft.specialists[id];
          const off = !value.enabled;
          return (
            <section
              key={id}
              className={cn(
                "flex flex-col rounded-2xl border border-slate-200/70 bg-white shadow-soft transition",
                off && "bg-slate-50/70",
              )}
            >
              <div className="flex items-start gap-3 border-b border-slate-100 p-4">
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl ring-1",
                    off ? "bg-slate-100 text-slate-400 ring-slate-200" : "bg-indigo-50 text-indigo-600 ring-indigo-100",
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
                    {name}
                    {lockedWhy ? (
                      <span title={lockedWhy} className="text-slate-400">
                        <Lock className="size-3.5" aria-label="Always on" />
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-500">{job}</p>
                </div>
                <Switch
                  className="mt-1"
                  checked={value.enabled}
                  disabled={Boolean(lockedWhy)}
                  aria-label={`${name} agent enabled`}
                  onCheckedChange={(enabled) => setSpecialist(id, { enabled: Boolean(enabled) })}
                />
              </div>
              <div className={cn("flex-1 space-y-4 p-4", off && "pointer-events-none opacity-50")}>
                {lockedWhy ? <p className="text-xs text-slate-400">{lockedWhy}</p> : null}
                {off ? <p className="text-xs text-amber-700">Disabled: these messages go to the Info agent.</p> : null}
                <Field
                  label="Hotel instructions"
                  hint={`${value.instructions.length}/${MAX_INSTRUCTIONS} · added after the agent's rules; the safety rules always win.`}
                >
                  <textarea
                    className="field min-h-24 text-sm"
                    rows={3}
                    maxLength={MAX_INSTRUCTIONS}
                    placeholder={PLACEHOLDERS[id]}
                    value={value.instructions}
                    onChange={(event) => setSpecialist(id, { instructions: event.target.value })}
                  />
                </Field>
                <Field label="Reply token budget" hint={`${TOKENS.min}–${TOKENS.max}. Caps the length of this agent's answer.`}>
                  <input
                    type="number"
                    className={cn(
                      "field w-32! tabular-nums",
                      (value.maxTokens < TOKENS.min || value.maxTokens > TOKENS.max) && "border-rose-300! focus:border-rose-400!",
                    )}
                    min={TOKENS.min}
                    max={TOKENS.max}
                    step={50}
                    value={value.maxTokens}
                    onChange={(event) => setSpecialist(id, { maxTokens: Number(event.target.value) })}
                  />
                </Field>
              </div>
            </section>
          );
        })}
      </div>

      <div className="sticky bottom-0 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-lift">
        <SaveBar
          dirty={dirty}
          saving={save.isPending}
          onSave={() => (tokensValid ? submit() : toast.error(`Token budgets must be ${TOKENS.min}–${TOKENS.max}.`))}
          onReset={() => setDraft(initial)}
        />
      </div>
    </div>
  );
}

const PLACEHOLDERS: Record<AgentId, string> = {
  info: "e.g. Mention the rooftop café when guests ask about dining.",
  booking: "e.g. For stays over 5 nights, say the team can offer a long-stay rate.",
  escalation: "e.g. For noise complaints, say the duty manager will call within 15 minutes.",
  smalltalk: "e.g. Greet with 'Vanakkam' for Tamil speakers.",
};
