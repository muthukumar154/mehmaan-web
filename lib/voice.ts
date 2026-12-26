import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";

/* Mirrors mehmaan-api src/voice/voice.service.ts status(). */
export interface VoiceStatus {
  enabled: boolean;
  /** The server has a Gemini key, so calls can be answered. */
  ready: boolean;
  model: string;
  today: { used: number; limit: number };
  inProgress: number;
  maxConcurrent: number;
}

/** One line of a call, as stored on the call's chat entry. */
export interface CallLine {
  who: "caller" | "assistant";
  text: string;
}

/** The payload of a "call" message in the Inbox. */
export interface CallEntry {
  callId: string;
  seconds: number;
  transcript: CallLine[];
  productCodes: string[];
  orderCode: string | null;
  handOff: string | null;
}

export function readCallEntry(payload: unknown): CallEntry | null {
  if (!payload || typeof payload !== "object") return null;
  const value = payload as Partial<CallEntry>;
  if (typeof value.callId !== "string" || !Array.isArray(value.transcript)) return null;
  return {
    callId: value.callId,
    seconds: typeof value.seconds === "number" ? value.seconds : 0,
    transcript: value.transcript.filter(
      (line): line is CallLine =>
        Boolean(line) && (line.who === "caller" || line.who === "assistant") && typeof line.text === "string",
    ),
    productCodes: Array.isArray(value.productCodes) ? value.productCodes : [],
    orderCode: typeof value.orderCode === "string" ? value.orderCode : null,
    handOff: typeof value.handOff === "string" ? value.handOff : null,
  };
}

const voiceKey = (slug: string) => ["voice", slug] as const;

export function useVoice(slug: string) {
  return useQuery({
    queryKey: voiceKey(slug),
    queryFn: () => api<VoiceStatus>(`/api/hotels/${slug}/voice`),
    // Today's count moves as calls come in.
    refetchInterval: 30_000,
  });
}

export function useSaveVoice(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) =>
      api<VoiceStatus>(`/api/hotels/${slug}/voice`, { method: "PUT", body: JSON.stringify({ enabled }) }),
    onSuccess: (status) => client.setQueryData(voiceKey(slug), status),
  });
}
