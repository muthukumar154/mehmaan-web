import { redirect } from "next/navigation";

/** Only redirects, so there is nothing for Next to check for instant loading. */
export const instant = false;

/** The platform area opens on the business list. */
export default function Page() {
  redirect("/admin/businesses");
}
