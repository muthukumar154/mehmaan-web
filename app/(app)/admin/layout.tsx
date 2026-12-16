import { HotelAdmin } from "@/components/admin/hotel-admin";

/** The platform area: platform admins only (the API enforces it too). */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <HotelAdmin>{children}</HotelAdmin>;
}
