import { siInstagram, siWhatsapp } from "simple-icons";
import { useId } from "react";
import { cn } from "@/lib/utils";

/** Official WhatsApp glyph (simple-icons, CC0) in WhatsApp green. */
export function WhatsAppLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label="WhatsApp" className={cn("size-4", className)}>
      <path d={siWhatsapp.path} fill={`#${siWhatsapp.hex}`} />
    </svg>
  );
}

/** Official Instagram glyph (simple-icons, CC0) with Instagram's brand gradient. */
export function InstagramLogo({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label="Instagram" className={cn("size-4", className)}>
      <defs>
        <radialGradient id={id} cx="0.3" cy="1.07" r="1.5">
          <stop offset="0" stopColor="#FFDD55" />
          <stop offset="0.1" stopColor="#FFDD55" />
          <stop offset="0.5" stopColor="#FF543E" />
          <stop offset="1" stopColor="#C837AB" />
        </radialGradient>
      </defs>
      <path d={siInstagram.path} fill={`url(#${id})`} />
    </svg>
  );
}
