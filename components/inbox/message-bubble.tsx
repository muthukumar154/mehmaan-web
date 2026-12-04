import { AlertCircle, Check, CheckCheck, Clock } from "lucide-react";
import { channelLabel, copy } from "@/lib/copy";
import { messageTime } from "@/lib/format";
import type { Message } from "@/lib/types";
import { cn } from "@/lib/utils";

function DeliveryIcon({ status }: { status: string | undefined }) {
  switch (status) {
    case "pending":
      return <Clock className="size-3" aria-label="Sending" />;
    case "sent":
      return <Check className="size-3" aria-label="Sent" />;
    case "delivered":
      return <CheckCheck className="size-3" aria-label="Delivered" />;
    case "read":
      return <CheckCheck className="size-3 text-sky-300" aria-label="Read" />;
    case "failed":
      return <AlertCircle className="size-3 text-red-300" aria-label="Failed" />;
    default:
      return null;
  }
}

export function MessageBubble({ message }: { message: Message }) {
  const inbound = message.direction === "inbound";
  const staff = message.role === "staff";
  const source = message.payload?.source;
  const fromApp = typeof source === "string" && source.endsWith("_app");
  const delivery = message.payload?.delivery;

  const label = inbound
    ? null
    : fromApp
      ? copy.conversation.repliedInApp(channelLabel[source.replace(/_app$/, "")] ?? "phone")
      : staff
        ? copy.conversation.staff
        : copy.conversation.bot;

  return (
    <div className={cn("flex", inbound ? "justify-start" : "justify-end")}>
      <div className={cn("max-w-[75%] space-y-1", inbound ? "items-start" : "items-end")}>
        {label ? <div className="px-1 text-right text-[11px] text-muted-foreground">{label}</div> : null}
        <div
          className={cn(
            "rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words shadow-xs",
            inbound && "rounded-bl-md border bg-white text-slate-900",
            !inbound && staff && "rounded-br-md bg-[#4338CA] text-white",
            !inbound && !staff && "rounded-br-md bg-[#1E1B4B] text-white",
          )}
        >
          {message.text ?? <span className="italic opacity-75">[{message.type}]</span>}
          <div
            className={cn(
              "mt-1 flex items-center justify-end gap-1 text-[10px]",
              inbound ? "text-muted-foreground" : "text-white/70",
            )}
          >
            {messageTime(message.createdAt)}
            {inbound ? null : <DeliveryIcon status={delivery?.status} />}
          </div>
        </div>
        {delivery?.status === "failed" && delivery.errorTitle ? (
          <div className="px-1 text-right text-[11px] text-destructive">{delivery.errorTitle}</div>
        ) : null}
      </div>
    </div>
  );
}
