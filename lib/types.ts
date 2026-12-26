export type HotelRole = "owner" | "staff" | "platform_admin";

import type { Industry } from "./industry";

export interface Me {
  user: { id: string; email: string; name: string };
  platformAdmin: boolean;
  hotels: Array<{
    id: string;
    slug: string;
    name: string;
    status: string;
    industry?: Industry;
    role: HotelRole;
    /** Takes bookings through the Mehmaan booking engine (provider "direct"). */
    bookingEngine: boolean;
  }>;
}

export type Channel = "whatsapp" | "instagram" | "web";

export interface Contact {
  phone?: string | null;
  name?: string | null;
  locale?: string | null;
  username?: string | null;
}

export interface ConversationSummary {
  id: string;
  channel: Channel;
  channelUserId: string;
  contact: Contact | null;
  status: string;
  botPaused: boolean;
  handoff: { requestedAt?: string | null; reason?: string | null } | null;
  /** Shops: a question the assistant left for the owner, while it keeps answering. */
  ownerAttention?: { question: string; at: string } | null;
  assignedTo: string | null;
  assignedAt: string | null;
  leadId: string | null;
  messageCount: number;
  lastMessageAt: string | null;
  lastMessageText: string | null;
  lastMessageRole: string | null;
  lastInboundAt: string | null;
  serviceWindowEndsAt: string | null;
  createdAt: string;
}

export interface Message {
  id: string;
  direction: "inbound" | "outbound";
  role: string;
  type: string;
  text: string | null;
  mediaId: string | null;
  payload: {
    source?: string;
    delivery?: { status?: string; errorTitle?: string | null };
    /** Catalogue answer: cards, a photo or a PDF (structured content). */
    content?: {
      kind?: "category" | "item" | "rooms" | "product";
      /** The welcome message's MP4. */
      video?: { url: string } | null;
      cards?: Array<{
        id: string;
        title: string;
        subtitle?: string;
        imageUrl: string | null;
        room?: {
          name: string;
          mealPlan: string | null;
          currency: string;
          nightlyRate: number | null;
          total: number | null;
          nights: number | null;
          roomsLeft: number | null;
        } | null;
      }>;
      images?: Array<{ url: string }>;
      document?: { url: string; label: string } | null;
    };
    interactive?: {
      kind?: "buttons" | "list" | "cta_url" | "cards";
      options?: Array<{
        id: string;
        title: string;
        value: string;
        description?: string | null;
      }>;
      cta?: { label: string; url: string };
    } | null;
    /** A submitted booking form (inbound messages of type "form"). */
    form?: {
      guestName: string;
      phone: string;
      email: string;
      checkIn: string;
      checkOut: string;
      adults: number;
      children: number;
      childAges: number[];
      rooms: number;
      specialRequests: string | null;
    } | null;
    choice?: {
      id: string;
      title: string;
      value: string;
      kind?: string | null;
    } | null;
    [key: string]: unknown;
  } | null;
  createdAt: string;
}

export interface ConversationContext {
  intent?: string | null;
  stage?: string | null;
  pendingFields: string[];
  selectedRoom?: string | null;
  stay?: {
    checkIn?: string | null;
    checkOut?: string | null;
    adults?: number | null;
    children?: number | null;
    rooms?: number | null;
  } | null;
}

export interface ConversationDetail extends ConversationSummary {
  messages: Message[];
  context?: ConversationContext | null;
  /** Platform admins only: where this chat's turns are in Langfuse. */
  trace?: { sessionId: string; url: string | null };
}

export type InboxFilter = "all" | "needs_human" | "mine" | "unassigned" | "resolved";
