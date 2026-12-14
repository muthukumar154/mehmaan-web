"use client";

import { BedDouble } from "lucide-react";
import { useHotel } from "@/components/shell/hotel-context";
import { EmptyState, PageBody, PageHeader, canManage } from "@/components/shell/page";
import { copy } from "@/lib/copy";
import { BookingEngineManager } from "./manager";

/** The hotel owner's view of the booking engine: rooms, rates, calendar and settings. */
export function RoomsPage() {
  const { me, hotel } = useHotel();

  return (
    <PageBody className="max-w-6xl">
      <PageHeader
        title={copy.shell.rooms}
        description="Your room types, prices and availability for online booking requests."
      />
      {canManage(hotel.role) ? (
        <BookingEngineManager key={hotel.slug} slug={hotel.slug} platformAdmin={me.platformAdmin} />
      ) : (
        <EmptyState icon={BedDouble} title="Owners only" description="Ask your hotel owner to change rooms and prices." />
      )}
    </PageBody>
  );
}
