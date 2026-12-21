import type { Metadata } from "next";
import { SizeCharts } from "@/components/products/size-charts";

export const metadata: Metadata = { title: "Size charts" };

/** Renders once the browser has a session (see ShopShell), so it is never instant. */
export const instant = false;

export default function SizeChartsPage() {
  return <SizeCharts />;
}
