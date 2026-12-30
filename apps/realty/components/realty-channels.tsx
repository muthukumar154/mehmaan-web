"use client";

import { Channels } from "@/components/channels/channels";
import { useHotel } from "@/components/shell/hotel-context";
import { canManage, PageBody, PageHeader } from "@/components/shell/page";

export function RealtyChannels() {
  const { hotel: business } = useHotel();
  return (
    <PageBody>
      <PageHeader title="Channels" description={`Connect WhatsApp and Instagram to ${business.name}.`} />
      <Channels slug={business.slug} editable={canManage(business.role)} />
    </PageBody>
  );
}
