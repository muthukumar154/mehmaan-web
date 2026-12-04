import { Globe } from "lucide-react";
import { InstagramLogo, WhatsAppLogo } from "@/components/brand/channel-logos";
import { channelLabel } from "@/lib/copy";
import { cn } from "@/lib/utils";

function ChannelLogo({ channel, className }: { channel: string; className?: string }) {
  if (channel === "whatsapp") return <WhatsAppLogo className={className} />;
  if (channel === "instagram") return <InstagramLogo className={className} />;
  return <Globe className={cn("size-4 text-sky-600", className)} aria-label="Website" />;
}

/** The channel's own logo; with a label in the conversation header. */
export function ChannelBadge({ channel, compact = false }: { channel: string; compact?: boolean }) {
  const label = channelLabel[channel] ?? channel;
  if (compact) {
    return (
      <span title={label} className="inline-flex shrink-0">
        <ChannelLogo channel={channel} className="size-[18px]" />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
      <ChannelLogo channel={channel} className="size-4" />
      {label}
    </span>
  );
}
