import type { Metadata } from "next";
import { Questions } from "@/components/questions/questions";

export const metadata: Metadata = { title: "Guest questions" };

/** Renders once the browser has a session (see AppShell), so it is never instant. */
export const instant = false;

export default function Page() {
  return <Questions />;
}
