import { redirect } from "next/navigation";

/** The platform area opens on the hotel list. */
export default function Page() {
  redirect("/admin/hotels");
}
