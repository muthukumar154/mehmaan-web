"use client";

import { createContext, useContext } from "react";
import type { Me } from "@/lib/types";

export interface HotelContextValue {
  me: Me;
  hotel: Me["hotels"][number];
  /** Whether the hotel's live event stream is connected. */
  live: boolean;
}

export const HotelContext = createContext<HotelContextValue | null>(null);

export function useHotel(): HotelContextValue {
  const value = useContext(HotelContext);
  if (!value) throw new Error("useHotel must be used inside <AppShell>.");
  return value;
}
