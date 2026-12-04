import type { Metadata } from "next";
import { Knowledge } from "@/components/knowledge/knowledge";

export const metadata: Metadata = { title: "Knowledge base" };

/** Renders once the browser has a session (see AppShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <Knowledge />;
}
