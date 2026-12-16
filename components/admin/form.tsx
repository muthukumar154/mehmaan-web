"use client";

import { Check, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** Small form building blocks shared by the admin console tabs. */

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

export function SaveBar({
  dirty,
  saving,
  onSave,
  onReset,
}: {
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  onReset?: () => void;
}) {
  return (
    <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
      <span className="text-xs text-slate-500">{dirty ? "Unsaved changes" : "All changes saved"}</span>
      {dirty && onReset ? (
        <Button variant="ghost" onClick={onReset} disabled={saving}>
          Discard
        </Button>
      ) : null}
      <Button disabled={!dirty || saving} onClick={onSave}>
        {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
        Save changes
      </Button>
    </div>
  );
}

export function ToggleRow({
  title,
  description,
  checked,
  onChange,
  disabled,
  badge,
}: {
  title: string;
  description: ReactNode;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  badge?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 p-4">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-medium text-slate-800">
          {title}
          {badge}
        </p>
        <p className="text-xs text-slate-500">{description}</p>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={(value) => onChange(Boolean(value))}
        disabled={disabled}
        aria-label={title}
      />
    </div>
  );
}

/** A labelled, monospaced read-only value with a copy affordance left to the browser. */
export function ReadOnlyValue({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="font-mono text-[13px] text-slate-800">{label}</p>
        {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
      </div>
      <code className="max-w-full select-all truncate rounded-md bg-slate-50 px-2 py-1 font-mono text-xs text-slate-600 ring-1 ring-slate-200/70">
        {value}
      </code>
    </div>
  );
}
