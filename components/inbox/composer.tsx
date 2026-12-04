"use client";

import { SendHorizontal } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { copy } from "@/lib/copy";
import { windowLeft } from "@/lib/format";
import { useReply } from "@/lib/queries";
import type { ConversationDetail } from "@/lib/types";

const MAX = 1000;

export function Composer({ slug, conversation }: { slug: string; conversation: ConversationDetail }) {
  const [text, setText] = useState("");
  const reply = useReply(slug, conversation.id);

  const blocked =
    conversation.channel === "web"
      ? copy.composer.webChat
      : conversation.status === "opted_out"
        ? copy.composer.optedOut
        : !windowLeft(conversation.serviceWindowEndsAt)
          ? copy.composer.windowClosed
          : null;

  function send() {
    const value = text.trim();
    if (!value || reply.isPending) return;
    setText("");
    reply.mutate(
      { text: value, clientMessageId: crypto.randomUUID() },
      {
        onError: (error) => {
          setText(value);
          const message =
            error instanceof ApiError && (error.code === "window_closed" || error.code === "opted_out")
              ? error.code === "window_closed"
                ? copy.composer.windowClosed
                : copy.composer.optedOut
              : error.message || copy.composer.failed;
          toast.error(message);
        },
      },
    );
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  if (blocked) {
    return (
      <div className="border-t bg-slate-50 px-4 py-3 text-sm text-muted-foreground" role="status">
        {blocked}
      </div>
    );
  }

  return (
    <div className="border-t bg-white p-3">
      <div className="flex items-end gap-2">
        <Textarea
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, MAX))}
          onKeyDown={onKeyDown}
          placeholder={copy.composer.placeholder}
          rows={2}
          className="max-h-40 min-h-[44px] resize-none"
          aria-label={copy.composer.send}
        />
        <Button onClick={send} disabled={!text.trim() || reply.isPending} size="lg">
          <SendHorizontal className="size-4" />
          {reply.isPending ? copy.composer.sending : copy.composer.send}
        </Button>
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
        <span>{conversation.botPaused ? "" : copy.composer.takeoverHint}</span>
        <span>
          {text.length}/{MAX}
        </span>
      </div>
    </div>
  );
}
