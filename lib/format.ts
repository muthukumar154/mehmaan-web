import type { Contact } from "./types";

export function displayName(contact: Contact | null, fallback: string, channel?: string): string {
  const known = contact?.name?.trim() || (contact?.username ? `@${contact.username}` : null) || contact?.phone;
  if (known) return known;
  // Website visitors are anonymous: show a short, stable label instead of the session id.
  return channel === "web" ? `Website visitor · ${fallback.slice(-4).toUpperCase()}` : fallback;
}

/** The second line under a name: the @handle or phone number. */
export function handle(contact: Contact | null, channelUserId: string, channel: string): string {
  if (channel === "instagram") return contact?.username ? `@${contact.username}` : "Instagram user";
  if (channel === "whatsapp") return contact?.phone ? `+${contact.phone.replace(/^\+/, "")}` : channelUserId;
  return "Website visitor";
}

export function initials(name: string): string {
  const parts = name.replace(/^[@+]/, "").split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "?").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase();
}

const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

export function shortTime(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay ? time.format(date) : day.format(date);
}

export function messageTime(iso: string): string {
  return time.format(new Date(iso));
}

/** "5h 12m" left in Meta's 24-hour window, or null once it has closed. */
export function windowLeft(endsAt: string | null, now = Date.now()): string | null {
  if (!endsAt) return null;
  const minutes = Math.floor((new Date(endsAt).getTime() - now) / 60_000);
  if (minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
