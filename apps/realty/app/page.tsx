import { redirect } from "next/navigation";

/** Only redirects, so there is nothing for Next to check for instant loading. */
export const instant = false;

/** No marketing site yet: the app opens on the listings (or sign-in, without a session). */
export default function Home() {
  redirect("/listings");
}
