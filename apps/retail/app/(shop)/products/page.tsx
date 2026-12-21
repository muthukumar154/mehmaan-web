import type { Metadata } from "next";
import { ProductsScreen } from "@/components/products/products-screen";

export const metadata: Metadata = { title: "Products" };

/** Renders once the browser has a session (see ShopShell), so it is never instant. */
export const instant = false;

export default function ProductsPage() {
  return <ProductsScreen />;
}
