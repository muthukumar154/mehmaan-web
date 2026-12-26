"use client";

import { Channels } from "@/components/channels/channels";
import { useHotel } from "@/components/shell/hotel-context";
import { canManage, PageBody, PageHeader } from "@/components/shell/page";

export function ShopChannels() {
  const { hotel: shop } = useHotel();
  return (
    <PageBody>
      <PageHeader title="Channels" description={`Connect WhatsApp and Instagram to ${shop.name}.`} />
      <Channels slug={shop.slug} editable={canManage(shop.role)} voice />
    </PageBody>
  );
}
