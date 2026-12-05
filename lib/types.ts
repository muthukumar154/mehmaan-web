export type HotelRole = "owner" | "staff" | "platform_admin";

export interface Me {
  user: { id: string; email: string; name: string };
  platformAdmin: boolean;
  hotels: Array<{ id: string; slug: string; name: string; status: string; role: HotelRole }>;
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
    interactive?: {
      kind?: "buttons" | "list" | "cta_url" | "flow";
      options?: Array<{
        id: string;
        title: string;
        value: string;
        description?: string | null;
      }>;
      cta?: { label: string; url: string };
      flow?: { id: string; token: string; cta: string };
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
}

export type InboxFilter = "all" | "needs_human" | "mine" | "unassigned";
