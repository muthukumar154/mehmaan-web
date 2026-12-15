"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";

/** A business's own Meta app. Owners and platform admins only. */
export interface MetaAppStatus {
  /** Its "own" app, the server's "shared" one, or null when there is none. */
  source: "own" | "shared" | null;
  appId: string | null;
  secretPreview: string | null;
  unreadable: boolean;
  encryptionConfigured: boolean;
}

const key = (slug: string) => ["meta-app", slug] as const;
const path = (slug: string) => `/api/hotels/${slug}/meta-app`;

export function useMetaApp(slug: string) {
  return useQuery({ queryKey: key(slug), queryFn: () => api<MetaAppStatus>(path(slug)) });
}

export function useMetaAppActions(slug: string) {
  const client = useQueryClient();
  const onSuccess = (status: MetaAppStatus) => {
    client.setQueryData(key(slug), status);
    // The console's connection checks and activity depend on the app.
    void client.invalidateQueries({ queryKey: ["admin", "hotel", slug] });
  };
  return {
    save: useMutation({
      mutationFn: (input: { appId: string; appSecret: string }) =>
        api<MetaAppStatus & { name: string | null }>(path(slug), { method: "PUT", body: JSON.stringify(input) }),
      onSuccess,
    }),
    clear: useMutation({
      mutationFn: () => api<MetaAppStatus>(path(slug), { method: "DELETE" }),
      onSuccess,
    }),
  };
}
