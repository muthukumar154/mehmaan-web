"use client";

import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Copy, Eye, EyeOff, KeyRound, Loader2, Pencil, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ApiError } from "@/lib/api";
import { revealSecret, useConfigActions, type SecretKey, type SecretStatus } from "@/lib/admin";

/** How long a revealed value stays on screen before it is masked again. */
export const REVEAL_SECONDS = 30;

export const SECRET_LABELS: Record<SecretKey, { label: string; description: string }> = {
  "whatsapp.token": { label: "whatsapp.accessToken", description: "Meta Cloud API access token (system user)" },
  "whatsapp.businessAccountId": { label: "whatsapp.businessAccountId", description: "WhatsApp Business Account (WABA) id" },
  "instagram.token": { label: "instagram.accessToken", description: "Instagram messaging token" },
  "djubo.apiKey": { label: "djubo.token", description: "DJUBO-TOKEN for availability and rates" },
  "djubo.hotelId": { label: "djubo.partnerHotelCode", description: "This hotel's code inside Djubo (partner_hotel_code)" },
  "djubo.taHotelId": { label: "djubo.taHotelId", description: "The hotel's TripAdvisor id (ta_hotel_id)" },
};

export function SecretRow({ slug, status }: { slug: string; status: SecretStatus }) {
  const { setSecret, clearSecret } = useConfigActions(slug);
  const client = useQueryClient();
  const meta = SECRET_LABELS[status.key];
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [asking, setAsking] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Drop the plaintext from memory after the countdown.
  useEffect(() => {
    if (!revealed) return;
    const timer = setTimeout(() => {
      if (secondsLeft <= 1) setRevealed(null);
      setSecondsLeft(secondsLeft - 1);
    }, 1_000);
    return () => clearTimeout(timer);
  }, [revealed, secondsLeft]);

  function save() {
    setSecret.mutate(
      { key: status.key, value: draft },
      {
        onSuccess: () => {
          toast.success(`${meta.label} saved`);
          setDraft("");
          setEditing(false);
          setRevealed(null);
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function clear() {
    clearSecret.mutate(status.key, {
      onSuccess: () => {
        toast(`${meta.label} cleared`);
        setConfirmClear(false);
        setRevealed(null);
      },
      onError: (error) => toast.error(error.message),
    });
  }

  const masked = status.sensitive
    ? `${"•".repeat(16)}${status.preview ?? ""}`
    : (status.preview ?? "");

  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-mono text-[13px] text-slate-800">
            {meta.label}
            {status.sensitive ? <KeyRound className="size-3.5 text-slate-400" aria-label="Encrypted" /> : null}
          </p>
          <p className="text-xs text-slate-500">{meta.description}</p>
        </div>

        <div className="flex min-w-0 items-center gap-1.5">
          {status.unreadable ? (
            <Pill tone="rose">
              <AlertTriangle className="size-3" /> Can&apos;t decrypt — replace it
            </Pill>
          ) : status.configured ? (
            <code className="max-w-[18rem] truncate rounded-md bg-slate-50 px-2 py-1 font-mono text-xs text-slate-600 ring-1 ring-slate-200/70">
              {revealed ?? masked}
            </code>
          ) : (
            <Pill>Not set</Pill>
          )}

          {status.configured && status.sensitive && !status.unreadable ? (
            revealed ? (
              <>
                <IconButton
                  label="Copy value"
                  onClick={() =>
                    void navigator.clipboard.writeText(revealed).then(() => toast.success("Copied"))
                  }
                >
                  <Copy className="size-4" />
                </IconButton>
                <IconButton label="Hide value" onClick={() => setRevealed(null)}>
                  <EyeOff className="size-4" />
                </IconButton>
                <span className="w-7 text-right text-[11px] tabular-nums text-slate-400">{secondsLeft}s</span>
              </>
            ) : (
              <IconButton label="Reveal value" onClick={() => setAsking(true)}>
                <Eye className="size-4" />
              </IconButton>
            )
          ) : null}

          {!editing ? (
            <IconButton label={status.configured ? "Replace value" : "Set value"} onClick={() => setEditing(true)}>
              <Pencil className="size-4" />
            </IconButton>
          ) : null}
          {status.configured && !editing ? (
            confirmClear ? (
              <Button size="sm" variant="destructive" onClick={clear} disabled={clearSecret.isPending}>
                {clearSecret.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Confirm clear
              </Button>
            ) : (
              <IconButton label="Clear value" onClick={() => setConfirmClear(true)} danger>
                <Trash2 className="size-4" />
              </IconButton>
            )
          ) : null}
        </div>
      </div>

      {editing ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            className="field flex-1 font-mono text-xs"
            type={status.sensitive ? "password" : "text"}
            autoComplete="off"
            spellCheck={false}
            placeholder={status.configured ? "New value (replaces the current one)" : "Value"}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && draft.trim()) save();
            }}
            autoFocus
            aria-label={`${meta.label} value`}
          />
          <Button size="sm" onClick={save} disabled={!draft.trim() || setSecret.isPending}>
            {setSecret.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Save
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditing(false);
              setDraft("");
            }}
          >
            <X className="size-3.5" />
            Cancel
          </Button>
        </div>
      ) : null}

      <RevealDialog
        open={asking}
        label={meta.label}
        onClose={() => setAsking(false)}
        onReveal={async (password) => {
          const value = await revealSecret(slug, status.key, password);
          setRevealed(value);
          setSecondsLeft(REVEAL_SECONDS);
          void client.invalidateQueries({ queryKey: ["admin", "hotel", slug, "activity"] });
        }}
      />
    </div>
  );
}

export function RevealDialog({
  open,
  label,
  onClose,
  onReveal,
}: {
  open: boolean;
  label: string;
  onClose: () => void;
  onReveal: (password: string) => Promise<void>;
}) {
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setPassword("");
    setError(null);
    onClose();
  }

  async function submit() {
    setPending(true);
    setError(null);
    try {
      await onReveal(password);
      close();
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.code === "wrong_password"
          ? "That password is not right."
          : (caught as Error).message,
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Reveal {label}</DialogTitle>
          <DialogDescription>
            Enter your own password. The value shows for {REVEAL_SECONDS} seconds and the reveal is recorded in this
            hotel&apos;s activity log.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (password) void submit();
          }}
        >
          <input
            className="field"
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoFocus
            aria-label="Your password"
          />
          {error ? <p className="text-sm text-rose-600">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={!password || pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Eye className="size-4" />}
              Reveal
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function IconButton({
  label,
  onClick,
  children,
  danger,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={
        danger
          ? "grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
          : "grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
      }
    >
      {children}
    </button>
  );
}
