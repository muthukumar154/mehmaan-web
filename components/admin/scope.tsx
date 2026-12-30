"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useHotel } from "@/components/shell/hotel-context";
import { industryOf, type Industry } from "@/lib/industry";

/** Which app the admin console runs in. The hotel and shop apps share its screens. */
export interface AdminScope {
  /** Only this kind of business is listed and created; null means every kind. */
  industry: Industry | null;
  /** Where the list of businesses lives, e.g. /admin/hotels. */
  base: string;
}

const AdminScopeContext = createContext<AdminScope>({ industry: null, base: "/admin/hotels" });

export function AdminScopeProvider({ value, children }: { value: AdminScope; children: ReactNode }) {
  return <AdminScopeContext.Provider value={value}>{children}</AdminScopeContext.Provider>;
}

export function useAdminScope(): AdminScope {
  return useContext(AdminScopeContext);
}

const WORDS = {
  hotel: { one: "hotel", One: "Hotel", Many: "Hotels", customers: "guests", customer: "guest" },
  retail: { one: "shop", One: "Shop", Many: "Shops", customers: "customers", customer: "customer" },
  realty: { one: "business", One: "Business", Many: "Businesses", customers: "customers", customer: "customer" },
};

/** Words for lists and pages that aren't about one business. */
export function useScopeWords() {
  return WORDS[useAdminScope().industry ?? "hotel"];
}

/** Words for the business being configured. */
export function useBusinessWords() {
  return WORDS[industryOf(useHotel().hotel)];
}
