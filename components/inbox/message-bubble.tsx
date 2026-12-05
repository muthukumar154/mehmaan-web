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
  const interactive = message.payload?.interactive;
  const choice = message.payload?.choice;
  const offered = interactive?.options ?? [];
  const hasChoices = Boolean(offered.length || interactive?.cta || interactive?.flow);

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
        {!inbound && hasChoices ? (
          <div
            className="flex flex-wrap justify-end gap-1 px-1"
            aria-label={copy.conversation.choicesOffered}
          >
            {offered.map((option) => (
              <span
                key={option.id}
                className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
              >
                {option.title}
              </span>
            ))}
            {interactive?.cta ? (
              <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] text-sky-700">
                {interactive.cta.label}
              </span>
            ) : null}
            {interactive?.flow ? (
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] text-indigo-700">
                {interactive.flow.cta}
              </span>
            ) : null}
          </div>
        ) : null}
        {inbound && choice && choice.title !== choice.value ? (
          <div className="px-1 text-[11px] text-muted-foreground">
            {copy.conversation.guestTapped(choice.title)}
          </div>
        ) : null}
        {delivery?.status === "failed" && delivery.errorTitle ? (
          <div className="px-1 text-right text-[11px] text-destructive">{delivery.errorTitle}</div>
        ) : null}
      </div>
    </div>
  );
}
