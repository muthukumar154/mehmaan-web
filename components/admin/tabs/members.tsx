"use client";

import { Loader2, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Panel, Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { initials } from "@/lib/format";
import { useMe } from "@/lib/queries";
import { useMemberActions, useMembers } from "@/lib/workspace";
import { Field } from "../form";
import { useBusinessWords } from "../scope";

/**
 * The hotel's team, managed by a platform admin. Same API as the owner's
 * Team tab; platform admins pass its permission check for every hotel.
 */
export function MembersTab({ slug }: { slug: string }) {
  const { data: me } = useMe();
  const words = useBusinessWords();
  const { data, isPending } = useMembers(slug);
  const { add, remove } = useMemberActions(slug);
  const empty = { email: "", name: "", password: "", role: "owner" as "owner" | "staff" };
  const [form, setForm] = useState(empty);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  function invite() {
    add.mutate(
      { email: form.email, name: form.name || undefined, password: form.password || undefined, role: form.role },
      {
        onSuccess: (result) => {
          toast.success(result.createdAccount ? "Account created and added" : `Added to the ${words.one}`);
          setForm(empty);
          setNeedsPassword(false);
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code === "password_required") {
            setNeedsPassword(true);
            toast.message("This person is new — set a temporary password.");
          } else toast.error(error.message);
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <Panel title="Members" description={`Owners manage settings and knowledge; staff answer ${words.customers}.`}>
        {isPending ? (
          <div className="space-y-2 p-5">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : data?.length ? (
          <ul className="divide-y divide-slate-100">
            {data.map((member) => (
              <li key={member.id} className="flex items-center gap-3 px-5 py-3.5">
                <span className="grid size-9 place-items-center rounded-full bg-brand text-xs font-semibold text-white">
                  {initials(member.name || member.email || "?")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {member.name || member.email}
                    {member.userId === me?.user.id ? <span className="ml-1.5 text-xs text-slate-400">(you)</span> : null}
                  </p>
                  <p className="truncate text-xs text-slate-500">{member.email}</p>
                </div>
                <Pill tone={member.role === "owner" ? "indigo" : "slate"} className="capitalize">
                  {member.role}
                </Pill>
                {member.userId === me?.user.id ? null : confirmRemove === member.id ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={remove.isPending}
                    onClick={() =>
                      remove.mutate(member.id, {
                        onSuccess: () => {
                          toast(`Removed from the ${words.one}`);
                          setConfirmRemove(null);
                        },
                        onError: (error) => toast.error(error.message),
                      })
                    }
                  >
                    Confirm
                  </Button>
                ) : (
                  <button
                    aria-label={`Remove ${member.email}`}
                    className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    onClick={() => setConfirmRemove(member.id)}
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-5 text-sm text-slate-500">No members yet.</p>
        )}
      </Panel>

      <Panel title="Add a member" description="Link an existing Mehmaan account, or create one with a temporary password.">
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Email">
            <input
              className="field"
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </Field>
          <Field label="Role">
            <select
              className="field"
              value={form.role}
              onChange={(event) => setForm({ ...form, role: event.target.value as "owner" | "staff" })}
            >
              <option value="owner">Owner — everything</option>
              <option value="staff">Staff — inbox and leads</option>
            </select>
          </Field>
          {needsPassword ? (
            <>
              <Field label="Name">
                <input className="field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
              </Field>
              <Field label="Temporary password" hint="At least 8 characters. Share it privately.">
                <input
                  className="field"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                />
              </Field>
            </>
          ) : null}
        </div>
        <div className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
          <Button disabled={!form.email.includes("@") || add.isPending} onClick={invite}>
            {add.isPending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
            Add member
          </Button>
        </div>
      </Panel>
    </div>
  );
}
