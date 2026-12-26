"use client";

import {
  Check,
  Minus,
  MessageSquareText,
  PackageCheck,
  Phone,
  Plus,
  Settings2,
  ShoppingBag,
  Store,
  Truck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { canManage, EmptyState, PageBody, PageHeader, Panel, Pill } from "@/components/shell/page";
import { useHotel } from "@/components/shell/hotel-context";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { shortTime } from "@/lib/format";
import {
  keptSubtotal,
  phoneLabel,
  useDecideOrder,
  useMarkPaid,
  useOrder,
  useOrders,
  useOrderSettings,
  useSaveOrderSettings,
  variantOf,
  type CustomerNotice,
  type Order,
  type OrderAction,
  type OrderPolicy,
  type OrderStatus,
  type OrderTab,
} from "@/lib/orders";
import { money, timeLeft } from "@/lib/reservations";
import { cn } from "@/lib/utils";

const LABEL: Record<OrderStatus, string> = {
  requested: "Waiting for you",
  confirmed: "Confirmed",
  rejected: "Rejected",
  expired: "Expired",
  cancelled: "Cancelled",
  completed: "Completed",
};

const TONE: Record<OrderStatus, "amber" | "emerald" | "rose" | "slate" | "indigo"> = {
  requested: "amber",
  confirmed: "emerald",
  rejected: "rose",
  expired: "slate",
  cancelled: "slate",
  completed: "indigo",
};

const TABS: Array<{ key: OrderTab; label: string; statuses: OrderStatus[] }> = [
  { key: "requested", label: "Waiting for you", statuses: ["requested"] },
  { key: "confirmed", label: "Confirmed", statuses: ["confirmed"] },
  { key: "done", label: "Done", statuses: ["completed", "rejected", "expired", "cancelled"] },
];

const NOTICE: Record<CustomerNotice, string | null> = {
  sent: "The customer has been told in their chat.",
  window_closed: "The customer's chat window has closed, so they were not messaged. Please call them.",
  no_chat: "This order has no chat, so the customer was not messaged. Please call them.",
  none: null,
};

const pieces = (order: Order) => order.items.reduce((sum, item) => sum + (item.confirmedQuantity ?? item.quantity), 0);

export function Orders() {
  const { hotel } = useHotel();
  const [tab, setTab] = useState<OrderTab>("requested");
  const [selected, setSelected] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { data, isPending } = useOrders(hotel.slug, tab);
  const settings = useOrderSettings(hotel.slug);
  const owner = canManage(hotel.role);
  const counts = data?.counts ?? {};
  const list = data?.orders ?? [];
  // Loaded on its own too, so the panel stays open after a decision moves the
  // order to another tab.
  const { data: picked } = useOrder(hotel.slug, selected);
  const current = list.find((order) => order.id === selected) ?? picked?.order ?? null;
  const noUpi = settings.data ? !settings.data.upiId : false;

  return (
    <PageBody>
      <PageHeader
        title="Orders"
        description="Orders customers sent from the chat. Confirm what you have (add the delivery charge), and the customer gets the total and your UPI ID. Orders you don't answer in time expire on their own."
        actions={
          owner ? (
            <Button variant="outline" onClick={() => setSettingsOpen((open) => !open)}>
              <Settings2 className="size-4" /> Order settings
            </Button>
          ) : null
        }
      />

      {owner && (settingsOpen || noUpi) && settings.data ? (
        <OrderSettings
          // Saved values start a fresh form.
          key={JSON.stringify(settings.data)}
          slug={hotel.slug}
          policy={settings.data}
          prompt={noUpi}
          onDone={() => setSettingsOpen(false)}
        />
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        {TABS.map((item) => (
          <button
            key={item.key}
            onClick={() => {
              setTab(item.key);
              setSelected(null);
            }}
            className={cn(
              "rounded-2xl border p-4 text-left transition",
              tab === item.key
                ? "border-transparent bg-brand text-white shadow-lift"
                : "border-slate-200/70 bg-white shadow-soft hover:-translate-y-0.5",
            )}
          >
            <p className={cn("text-xs font-medium", tab === item.key ? "text-indigo-100" : "text-slate-500")}>
              {item.label}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {item.statuses.reduce((sum, status) => sum + (counts[status] ?? 0), 0)}
            </p>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_420px]">
        <Panel>
          {isPending && !data ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-14 w-full" />
              ))}
            </div>
          ) : list.length ? (
            <ul className="divide-y divide-slate-100">
              {list.map((order) => {
                const left = order.status === "requested" ? timeLeft(order.holdExpiresAt) : null;
                const count = pieces(order);
                return (
                  <li key={order.id}>
                    <button
                      onClick={() => setSelected(order.id)}
                      className={cn(
                        "flex w-full items-center gap-4 px-5 py-3.5 text-left transition hover:bg-slate-50/70",
                        selected === order.id && "bg-indigo-50/60",
                      )}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100">
                        {order.fulfilment === "pickup" ? (
                          <Store className="size-4 text-indigo-500" />
                        ) : (
                          <Truck className="size-4 text-indigo-500" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-900">
                          {order.customer.name ?? "Customer"}{" "}
                          <span className="font-normal text-slate-400">· {order.code}</span>
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {order.items.map((item) => item.name).join(", ")} · {count} piece{count === 1 ? "" : "s"}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {order.paidAt ? <Pill tone="emerald">Paid</Pill> : null}
                          <Pill tone={TONE[order.status]}>{LABEL[order.status]}</Pill>
                        </div>
                        <p className="mt-1 text-xs tabular-nums text-slate-500">
                          {left ? `Expires ${left}` : money(order.total)}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              icon={ShoppingBag}
              title={tab === "requested" ? "No orders waiting" : "No orders here yet"}
              description={
                tab === "requested"
                  ? "When a customer sends an order in chat, it shows up here and you get an email."
                  : undefined
              }
            />
          )}
        </Panel>

        {current ? (
          <Detail
            key={`${current.id}:${current.status}`}
            slug={hotel.slug}
            order={current}
            upi={settings.data?.upiId ?? null}
            onClose={() => setSelected(null)}
          />
        ) : (
          <Panel className="hidden lg:block">
            <EmptyState icon={ShoppingBag} title="Pick an order" description="Its items and actions show here." />
          </Panel>
        )}
      </div>
    </PageBody>
  );
}

function Detail({
  slug,
  order,
  upi,
  onClose,
}: {
  slug: string;
  order: Order;
  upi: string | null;
  onClose: () => void;
}) {
  const decide = useDecideOrder(slug);
  const markPaid = useMarkPaid(slug);
  const { data } = useOrder(slug, order.id);
  const [kept, setKept] = useState(() => order.items.map((item) => item.confirmedQuantity ?? item.quantity));
  const [delivery, setDelivery] = useState("");
  const [note, setNote] = useState("");
  const [rejecting, setRejecting] = useState(false);
  // Cancelling a confirmed order tells the customer: one more step, with a reason.
  const [cancelling, setCancelling] = useState(false);
  const deciding = order.status === "requested";
  const isDelivery = order.fulfilment === "delivery";
  const subtotal = deciding ? keptSubtotal(order.items, kept) : order.subtotal;
  const charge = deciding ? Math.round(Number(delivery || 0) * 100) : (order.deliveryCharge ?? 0);
  const validCharge = !deciding || !isDelivery || (delivery.trim() !== "" && Number(delivery) >= 0);
  const left = deciding ? timeLeft(order.holdExpiresAt) : null;
  const phone = phoneLabel(order.customer.phone);

  const act = (action: OrderAction, done: string) =>
    decide.mutate(
      {
        id: order.id,
        action,
        note,
        ...(action === "confirm"
          ? { quantities: kept, deliveryCharge: isDelivery ? charge : 0 }
          : {}),
      },
      {
        onSuccess: ({ customerNotice }) => {
          const notice = NOTICE[customerNotice];
          toast.success(done, notice ? { description: notice } : undefined);
          setRejecting(false);
          setCancelling(false);
          setNote("");
        },
        onError: (error) => toast.error(error.message),
      },
    );

  return (
    <Panel className="h-fit">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {order.code} · {order.channel === "instagram" ? "Instagram" : "WhatsApp"}
          </p>
          <p className="mt-0.5 text-lg font-semibold text-slate-900">{order.customer.name ?? "Customer"}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <Pill tone={TONE[order.status]}>{LABEL[order.status]}</Pill>
            {order.paidAt ? <Pill tone="emerald">Paid</Pill> : null}
            {left ? <span className="text-xs text-amber-700">Expires {left}</span> : null}
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
          {deciding ? "Items · set what you have" : "Items"}
        </p>
        <ul className="mt-2 space-y-3">
          {order.items.map((item, index) => {
            const count = deciding ? kept[index] : (item.confirmedQuantity ?? item.quantity);
            const removed = count === 0;
            return (
              <li key={index} className="flex items-start gap-3 text-sm">
                <div className={cn("min-w-0 flex-1", removed && "text-slate-400 line-through")}>
                  <p className="font-medium">
                    {item.name} <span className="font-normal text-slate-400">· {item.code}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {variantOf(item)} · {money(item.unitPrice)} each
                    {!deciding && count < item.quantity ? ` · asked for ${item.quantity}` : ""}
                  </p>
                </div>
                {deciding ? (
                  <div className="flex items-center gap-1">
                    <button
                      aria-label={`One less ${item.name}`}
                      disabled={count === 0}
                      onClick={() => setKept((all) => all.map((value, i) => (i === index ? value - 1 : value)))}
                      className="grid size-7 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="w-7 text-center tabular-nums">{count}</span>
                    <button
                      aria-label={`One more ${item.name}`}
                      disabled={count >= item.quantity}
                      onClick={() => setKept((all) => all.map((value, i) => (i === index ? value + 1 : value)))}
                      className="grid size-7 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="tabular-nums text-slate-600">× {count}</span>
                )}
              </li>
            );
          })}
        </ul>

        <dl className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-sm">
          <Line label="Subtotal">{money(subtotal)}</Line>
          {isDelivery ? (
            <Line label="Delivery">
              {deciding ? (
                <span className="inline-flex items-center gap-1">
                  ₹
                  <input
                    inputMode="decimal"
                    value={delivery}
                    onChange={(event) => setDelivery(event.target.value.replace(/[^\d.]/g, ""))}
                    placeholder="0"
                    aria-label="Delivery charge in rupees"
                    className="field h-8 w-20 py-1 text-right"
                  />
                </span>
              ) : (
                money(order.deliveryCharge ?? 0)
              )}
            </Line>
          ) : null}
          <Line label="Total">
            <span className="font-semibold">{money(subtotal + (isDelivery ? charge : 0))}</span>
          </Line>
        </dl>
      </div>

      <dl className="space-y-3 border-t border-slate-100 p-5 text-sm">
        <Row label={isDelivery ? "Deliver to" : "Pickup"}>
          {isDelivery ? (
            <>
              <p>{order.customer.address ?? "—"}</p>
              {order.customer.pin ? <p className="text-xs text-slate-500">PIN {order.customer.pin}</p> : null}
            </>
          ) : (
            "From the shop"
          )}
        </Row>
        <Row label="Customer">
          {phone ? (
            <a
              href={`tel:${phone.replace(/\s/g, "")}`}
              className="inline-flex items-center gap-1.5 text-indigo-600 hover:underline"
            >
              <Phone className="size-3.5" />
              {phone}
            </a>
          ) : (
            "—"
          )}
          {order.conversationId ? (
            <Link
              href={`/inbox?c=${order.conversationId}`}
              className="mt-1 flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:underline"
            >
              <MessageSquareText className="size-3.5" /> Open chat
            </Link>
          ) : null}
        </Row>
        {order.decisionNote ? <Row label="Note">{order.decisionNote}</Row> : null}
        <Row label="Ordered">{shortTime(order.createdAt)}</Row>
      </dl>

      {deciding ? (
        <div className="space-y-3 border-t border-slate-100 p-5">
          {rejecting ? (
            <>
              <label className="block text-xs font-medium text-slate-600" htmlFor="reject-note">
                Reason for the customer (optional)
              </label>
              <textarea
                id="reject-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={500}
                rows={3}
                placeholder="e.g. Sorry, this design is sold out. A similar one is KUR-118."
                className="field w-full resize-none py-2"
              />
              <div className="flex gap-2">
                <Button variant="destructive" disabled={decide.isPending} onClick={() => act("reject", "Order rejected")}>
                  Reject order
                </Button>
                <Button variant="ghost" onClick={() => setRejecting(false)}>
                  Back
                </Button>
              </div>
            </>
          ) : (
            <>
              {!upi ? (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Add your UPI ID in Order settings, so the customer knows where to pay.
                </p>
              ) : null}
              {isDelivery && !validCharge ? (
                <p className="text-xs text-slate-500">Enter the delivery charge (0 for free delivery).</p>
              ) : null}
              <div className="flex gap-2">
                <Button
                  disabled={decide.isPending || !validCharge || kept.every((value) => value === 0)}
                  onClick={() => act("confirm", "Order confirmed")}
                  className="flex-1"
                >
                  <Check className="size-4" />
                  {kept.some((value, index) => value < order.items[index].quantity) ? "Confirm what's kept" : "Confirm order"}
                </Button>
                <Button variant="outline" disabled={decide.isPending} onClick={() => setRejecting(true)}>
                  Reject
                </Button>
              </div>
            </>
          )}
        </div>
      ) : order.status === "confirmed" && cancelling ? (
        <div className="space-y-3 border-t border-slate-100 p-5">
          <label className="block text-xs font-medium text-slate-600" htmlFor="cancel-note">
            Reason for the customer (optional)
          </label>
          <textarea
            id="cancel-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder="e.g. Sorry, this piece got damaged in our store."
            className="field w-full resize-none py-2"
          />
          <p className="text-xs text-slate-500">
            The customer is told in the chat, and the pieces go back into stock.
            {order.paidAt ? " This order is marked paid: refund the customer yourself." : ""}
          </p>
          <div className="flex gap-2">
            <Button variant="destructive" disabled={decide.isPending} onClick={() => act("cancel", "Order cancelled")}>
              Cancel order
            </Button>
            <Button variant="ghost" onClick={() => setCancelling(false)}>
              Keep order
            </Button>
          </div>
        </div>
      ) : order.status === "confirmed" ? (
        <div className="flex flex-wrap gap-2 border-t border-slate-100 p-5">
          <Button
            variant="outline"
            disabled={markPaid.isPending}
            onClick={() =>
              markPaid.mutate(
                { id: order.id, paid: !order.paidAt },
                {
                  onSuccess: () => toast.success(order.paidAt ? "Marked not paid" : "Marked paid"),
                  onError: (error) => toast.error(error.message),
                },
              )
            }
          >
            {order.paidAt ? "Mark not paid" : "Mark paid"}
          </Button>
          <Button variant="outline" disabled={decide.isPending} onClick={() => act("complete", "Order completed")}>
            <PackageCheck className="size-4" /> Delivered / collected
          </Button>
          <Button variant="destructive" disabled={decide.isPending} onClick={() => setCancelling(true)}>
            Cancel order
          </Button>
        </div>
      ) : null}

      {data?.events.length ? (
        <div className="border-t border-slate-100 p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">History</p>
          <ol className="mt-2 space-y-1.5 text-xs text-slate-600">
            {data.events.map((event, index) => (
              <li key={index}>
                <span className="text-slate-400">{shortTime(event.at)}</span> ·{" "}
                {event.fromStatus === event.toStatus && event.note ? event.note : LABEL[event.toStatus]}
                {event.actorType === "system" ? " (automatic)" : event.actorType === "customer" ? " (by customer)" : ""}
                {event.note && event.fromStatus !== event.toStatus ? ` — “${event.note}”` : ""}
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </Panel>
  );
}

function OrderSettings({
  slug,
  policy,
  prompt,
  onDone,
}: {
  slug: string;
  policy: OrderPolicy;
  prompt: boolean;
  onDone: () => void;
}) {
  const save = useSaveOrderSettings(slug);
  const [form, setForm] = useState(policy);
  const set = <K extends keyof OrderPolicy>(key: K, value: OrderPolicy[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  return (
    <Panel className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">Order settings</p>
          <p className="text-sm text-slate-500">
            {prompt
              ? "Add your UPI ID before you confirm your first order: customers are sent it with their total."
              : "How customers order and pay."}
          </p>
        </div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="UPI ID" hint="Sent to the customer with the total. The app never checks payments.">
          <input
            value={form.upiId ?? ""}
            onChange={(event) => set("upiId", event.target.value)}
            placeholder="yourshop@okicici"
            className="field w-full"
          />
        </Field>
        <Field label="Name on UPI" hint="So the customer knows they're paying the right person.">
          <input
            value={form.upiName ?? ""}
            onChange={(event) => set("upiName", event.target.value)}
            placeholder="Shop or owner name"
            className="field w-full"
          />
        </Field>
        <div className="space-y-3">
          <Toggle label="Delivery" checked={form.delivery} onChange={(value) => set("delivery", value)} />
          <Toggle label="Pickup from the shop" checked={form.pickup} onChange={(value) => set("pickup", value)} />
        </div>
        {form.pickup ? (
          <Field label="Pickup address" hint="Sent to customers who pick up.">
            <input
              value={form.pickupAddress ?? ""}
              onChange={(event) => set("pickupAddress", event.target.value)}
              placeholder="Shop address"
              className="field w-full"
            />
          </Field>
        ) : (
          <div />
        )}
        <Field label="Answer orders within" hint="After this, the order expires and the customer is told.">
          <select
            value={form.holdHours}
            onChange={(event) => set("holdHours", Number(event.target.value))}
            className="field w-full"
          >
            {[4, 8, 12, 24, 48].map((hours) => (
              <option key={hours} value={hours}>
                {hours} hours
              </option>
            ))}
          </select>
        </Field>
        <Field label="Remind me after" hint="An email if an order is still waiting.">
          <select
            value={form.remindAfterHours}
            onChange={(event) => set("remindAfterHours", Number(event.target.value))}
            className="field w-full"
          >
            {[1, 2, 4, 6].map((hours) => (
              <option key={hours} value={hours}>
                {hours} hour{hours === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="mt-4 flex gap-2">
        <Button
          disabled={save.isPending || (!form.delivery && !form.pickup)}
          onClick={() =>
            save.mutate(
              {
                upiId: form.upiId?.trim() ?? "",
                upiName: form.upiName?.trim() ?? "",
                delivery: form.delivery,
                pickup: form.pickup,
                pickupAddress: form.pickupAddress?.trim() ?? "",
                holdHours: form.holdHours,
                remindAfterHours: form.remindAfterHours,
              },
              {
                onSuccess: () => {
                  toast.success("Order settings saved");
                  onDone();
                },
                onError: (error) => toast.error(error.message),
              },
            )
          }
        >
          Save
        </Button>
        {!prompt ? (
          <Button variant="ghost" onClick={onDone}>
            Close
          </Button>
        ) : null}
      </div>
    </Panel>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-slate-400">{hint}</span> : null}
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm text-slate-700">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="tabular-nums text-slate-900">{children}</dd>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-slate-900">{children}</dd>
    </div>
  );
}
