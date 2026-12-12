import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingPage } from "@/components/booking/booking-page";

export const metadata: Metadata = {
  title: "Book your stay",
  robots: { index: false, follow: false },
  // The token is a credential: never send it to another site as a referrer.
  referrer: "no-referrer",
};

/** The booking form reads its token from the URL in the browser, so it is never instant. */
export const instant = false;

export default function BookPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
      <BookingPage />
    </Suspense>
  );
}
