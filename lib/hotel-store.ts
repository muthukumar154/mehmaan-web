"use client";

import { useSyncExternalStore } from "react";

const KEY = "mehmaan.hotel";
const listeners = new Set<() => void>();

/** The hotel picked in the switcher, remembered per browser (null on the server). */
export function useStoredHotel(): [string | null, (slug: string) => void] {
  const value = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => window.localStorage.getItem(KEY),
    () => null,
  );
  return [value, storeHotel];
}

function storeHotel(slug: string): void {
  window.localStorage.setItem(KEY, slug);
  for (const listener of listeners) listener();
}
