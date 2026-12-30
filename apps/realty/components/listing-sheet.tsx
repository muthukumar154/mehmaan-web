"use client";

import { ExternalLink, ImagePlus, Camera, Loader2, Lock, MapPin, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Field } from "@/components/admin/form";
import { Chip } from "@/components/products/chip";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  AREA_UNITS,
  checkMapPin,
  KIND_LABEL,
  KINDS,
  STATUS_LABEL,
  STATUSES,
  UNIT_LABEL,
  uploadListingPhoto,
  useListingActions,
  type AreaUnit,
  type Deal,
  type Kind,
  type Listing,
  type ListingInput,
  type ListingStatus,
} from "@/lib/realty";
import { cn } from "@/lib/utils";

const MAX_PHOTOS = 12;

/** Text in a form field → number, or null when empty or not a number. */
function num(text: string): number | null {
  const clean = text.replace(/[,\s₹]/g, "");
  if (!clean) return null;
  const value = Number(clean);
  return Number.isFinite(value) ? value : null;
}
const rupeesToPaise = (text: string) => {
  const value = num(text);
  return value == null ? null : Math.round(value * 100);
};
const paiseText = (paise: number | null | undefined) => (paise == null ? "" : String(Math.round(paise / 100)));
const list = (text: string) =>
  text
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

type AreaField = { value: string; unit: AreaUnit };
const area = (sqft: number | null | undefined): AreaField => ({ value: sqft ? String(sqft) : "", unit: "sqft" });

function initial(listing: Listing | null) {
  return {
    code: listing?.code ?? "",
    status: listing?.status ?? ("available" as ListingStatus),
    deal: listing?.deal ?? ("sale" as Deal),
    kind: listing?.kind ?? ("flat" as Kind),
    subtype: listing?.subtype ?? "",
    title: listing?.title ?? "",
    description: listing?.description ?? "",
    price: paiseText(listing?.price),
    rent: paiseText(listing?.rent),
    deposit: paiseText(listing?.deposit),
    maintenance: paiseText(listing?.maintenance),
    builtUp: area(listing?.areas?.builtUp),
    carpet: area(listing?.areas?.carpet),
    plot: area(listing?.areas?.plot),
    bhk: listing?.bhk?.toString() ?? "",
    bathrooms: listing?.bathrooms?.toString() ?? "",
    floor: listing?.floor?.toString() ?? "",
    totalFloors: listing?.totalFloors?.toString() ?? "",
    facing: listing?.facing ?? "",
    furnishing: listing?.furnishing ?? "",
    parking: listing?.parking ?? "",
    amenities: listing?.amenities.join(", ") ?? "",
    approvals: listing?.approvals.join(", ") ?? "",
    possession: listing?.possession ?? "",
    project: listing?.project ?? "",
    builder: listing?.builder ?? "",
    line1: listing?.address.line1 ?? "",
    locality: listing?.address.locality ?? "",
    city: listing?.address.city ?? "",
    pincode: listing?.address.pincode ?? "",
    nearby: listing?.nearby.join(", ") ?? "",
    mapUrl: listing?.pin?.url ?? "",
    ownerName: listing?.owner?.name ?? "",
    ownerPhone: listing?.owner?.phone ?? "",
    ownerNotes: listing?.owner?.notes ?? "",
  };
}
type Form = ReturnType<typeof initial>;

export function ListingSheet({
  slug,
  listing,
  editable,
  onClose,
}: {
  slug: string;
  listing: Listing | null;
  editable: boolean;
  onClose: () => void;
}) {
  const actions = useListingActions(slug);
  const [form, setForm] = useState<Form>(() => initial(listing));
  const [photos, setPhotos] = useState(listing?.photos ?? []);
  const [uploading, setUploading] = useState(false);
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(listing?.pin ?? null);
  const [checkingPin, setCheckingPin] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => ({ ...current, [key]: value }));
  const text = (key: keyof Form) => ({
    value: form[key] as string,
    onChange: (event: { target: { value: string } }) => set(key, event.target.value as never),
  });

  const plot = form.kind === "plot";
  const rooms = !plot;
  const floors = form.kind === "flat" || form.kind === "commercial";
  const land = form.kind === "plot" || form.kind === "house" || form.kind === "villa" || form.kind === "commercial";
  const saving = actions.save.isPending || actions.remove.isPending;

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, MAX_PHOTOS - photos.length)) {
        const uploaded = await uploadListingPhoto(slug, file);
        setPhotos((current) => [...current, uploaded]);
      }
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function checkPin() {
    if (!form.mapUrl.trim()) return;
    setCheckingPin(true);
    try {
      setPin(await checkMapPin(slug, form.mapUrl.trim()));
    } catch (error) {
      setPin(null);
      toast.error((error as Error).message);
    } finally {
      setCheckingPin(false);
    }
  }

  function areaInput(field: AreaField): ListingInput["areas"]["builtUp"] {
    const value = num(field.value);
    return value ? { value, unit: field.unit } : null;
  }

  function save() {
    const input: ListingInput = {
      code: form.code.trim() || null,
      status: form.status,
      deal: form.deal,
      kind: form.kind,
      subtype: form.subtype.trim() || null,
      title: form.title.trim(),
      description: form.description.trim() || null,
      price: form.deal === "sale" ? rupeesToPaise(form.price) : null,
      rent: form.deal === "rent" ? rupeesToPaise(form.rent) : null,
      deposit: form.deal === "rent" ? rupeesToPaise(form.deposit) : null,
      maintenance: rupeesToPaise(form.maintenance),
      areas: {
        builtUp: plot ? null : areaInput(form.builtUp),
        carpet: plot ? null : areaInput(form.carpet),
        plot: land ? areaInput(form.plot) : null,
      },
      bhk: rooms ? num(form.bhk) : null,
      bathrooms: rooms ? num(form.bathrooms) : null,
      floor: floors ? num(form.floor) : null,
      totalFloors: rooms ? num(form.totalFloors) : null,
      facing: form.facing.trim() || null,
      furnishing: rooms && form.furnishing ? (form.furnishing as Listing["furnishing"]) : null,
      parking: form.parking.trim() || null,
      amenities: list(form.amenities),
      approvals: list(form.approvals),
      possession: form.possession.trim() || null,
      availableFrom: null,
      project: form.project.trim() || null,
      builder: form.builder.trim() || null,
      address: {
        line1: form.line1.trim() || null,
        locality: form.locality.trim(),
        city: form.city.trim(),
        pincode: form.pincode.trim() || null,
      },
      nearby: list(form.nearby),
      mapUrl: form.mapUrl.trim() || null,
      photoFileIds: photos.map((photo) => photo.fileId),
      owner:
        form.ownerName.trim() || form.ownerPhone.trim() || form.ownerNotes.trim()
          ? {
              name: form.ownerName.trim() || null,
              phone: form.ownerPhone.trim() || null,
              notes: form.ownerNotes.trim() || null,
            }
          : null,
    };
    actions.save.mutate(
      { id: listing?.id ?? null, input },
      {
        onSuccess: (saved) => {
          toast.success(listing ? `${saved.code} saved` : `${saved.code} added`);
          onClose();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function remove() {
    if (!listing) return;
    actions.remove.mutate(listing.id, {
      onSuccess: () => {
        toast.success(`${listing.code} deleted`);
        onClose();
      },
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <Sheet open onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader className="border-b px-5 py-4 pr-14">
          <SheetTitle className="text-lg">{listing ? `${editable ? "Edit" : ""} ${listing.code}`.trim() : "Add listing"}</SheetTitle>
          {listing?.source === "supabase" ? (
            <p className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-800">
              Synced from Supabase. Change it there: edits here to fields that come from Supabase are replaced at the next sync.
            </p>
          ) : null}
          <SheetDescription>Customers are told only what you enter here. The owner box stays private.</SheetDescription>
        </SheetHeader>

        <fieldset disabled={!editable || saving} className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <Section title="Photos">
            <div className="flex flex-wrap gap-2">
              {photos.map((photo) => (
                <div key={photo.fileId} className="relative size-24 overflow-hidden rounded-lg ring-1 ring-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt="" className="size-full object-cover" />
                  {editable ? (
                    <button
                      type="button"
                      aria-label="Remove photo"
                      className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white"
                      onClick={() => setPhotos((current) => current.filter((other) => other.fileId !== photo.fileId))}
                    >
                      <X className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              ))}
              {editable && photos.length < MAX_PHOTOS ? (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="grid size-24 place-items-center rounded-lg border border-dashed border-slate-300 text-slate-500 hover:border-indigo-300 hover:text-indigo-600"
                >
                  {uploading ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
                  <span className="text-xs">{uploading ? "Uploading" : "Add"}</span>
                </button>
              ) : null}
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(event) => void addPhotos(event.target.files)}
              />
            </div>
          </Section>

          <Section title="Property">
            <div className="flex flex-wrap gap-2">
              <Chip selected={form.deal === "sale"} onClick={() => set("deal", "sale")}>
                For sale
              </Chip>
              <Chip selected={form.deal === "rent"} onClick={() => set("deal", "rent")}>
                For rent
              </Chip>
            </div>
            <div className="flex flex-wrap gap-2">
              {KINDS.map((option) => (
                <Chip key={option} selected={form.kind === option} onClick={() => set("kind", option)}>
                  {KIND_LABEL[option]}
                </Chip>
              ))}
            </div>
            <Field label="Title" hint="What customers see first, e.g. 2BHK flat in Anna Nagar West.">
              <input className="field" maxLength={100} {...text("title")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Kind of space (optional)" hint="e.g. office, shop, warehouse, PG, duplex.">
                <input className="field" maxLength={40} {...text("subtype")} />
              </Field>
              <Field label="Code (optional)" hint={listing ? undefined : "Left empty, one is given: FL-101, PL-101…"}>
                <input className="field font-mono uppercase" maxLength={16} {...text("code")} />
              </Field>
            </div>
            <Field label="Description">
              <textarea className="field min-h-24" maxLength={2000} {...text("description")} />
            </Field>
          </Section>

          <Section title="Price">
            {form.deal === "sale" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Price (₹)" hint="In rupees, e.g. 8500000 for ₹85 lakh.">
                  <input className="field" inputMode="numeric" {...text("price")} />
                </Field>
                <Field label="Maintenance a month (₹, optional)">
                  <input className="field" inputMode="numeric" {...text("maintenance")} />
                </Field>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Rent a month (₹)">
                  <input className="field" inputMode="numeric" {...text("rent")} />
                </Field>
                <Field label="Deposit (₹)">
                  <input className="field" inputMode="numeric" {...text("deposit")} />
                </Field>
                <Field label="Maintenance (₹)">
                  <input className="field" inputMode="numeric" {...text("maintenance")} />
                </Field>
              </div>
            )}
          </Section>

          <Section title="Size and details">
            {rooms ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <AreaInput label="Built-up area" value={form.builtUp} onChange={(value) => set("builtUp", value)} />
                <AreaInput label="Carpet area (optional)" value={form.carpet} onChange={(value) => set("carpet", value)} />
              </div>
            ) : null}
            {land ? (
              <AreaInput
                label={plot ? "Plot area" : "Land / plot area (optional)"}
                value={form.plot}
                onChange={(value) => set("plot", value)}
              />
            ) : null}
            {rooms ? (
              <div className="grid gap-4 sm:grid-cols-4">
                <Field label="BHK">
                  <input className="field" inputMode="numeric" {...text("bhk")} />
                </Field>
                <Field label="Bathrooms">
                  <input className="field" inputMode="numeric" {...text("bathrooms")} />
                </Field>
                {floors ? (
                  <Field label="Floor" hint="0 = ground">
                    <input className="field" inputMode="numeric" {...text("floor")} />
                  </Field>
                ) : null}
                <Field label="Total floors">
                  <input className="field" inputMode="numeric" {...text("totalFloors")} />
                </Field>
              </div>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Facing">
                <input className="field" placeholder="e.g. East" maxLength={20} {...text("facing")} />
              </Field>
              {rooms ? (
                <Field label="Furnishing">
                  <select className="field" {...text("furnishing")}>
                    <option value="">Not set</option>
                    <option value="unfurnished">Unfurnished</option>
                    <option value="semi">Semi-furnished</option>
                    <option value="full">Fully furnished</option>
                  </select>
                </Field>
              ) : null}
              <Field label="Parking">
                <input className="field" placeholder="e.g. 1 covered car" maxLength={60} {...text("parking")} />
              </Field>
            </div>
            <Field label="Amenities" hint="Separate with commas: lift, gym, power backup.">
              <input className="field" {...text("amenities")} />
            </Field>
          </Section>

          <Section title="Location">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Locality">
                <input className="field" placeholder="e.g. Anna Nagar" maxLength={80} {...text("locality")} />
              </Field>
              <Field label="City">
                <input className="field" placeholder="e.g. Chennai" maxLength={60} {...text("city")} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
              <Field label="Street address (optional)" hint="The assistant may share this with customers.">
                <input className="field" maxLength={200} {...text("line1")} />
              </Field>
              <Field label="PIN code">
                <input className="field" inputMode="numeric" maxLength={6} {...text("pincode")} />
              </Field>
            </div>
            <Field label="Also known as / nearby areas" hint="Separate with commas. Customers searching these find this listing.">
              <input className="field" {...text("nearby")} />
            </Field>
            <Field
              label="Google Maps link"
              hint="In Google Maps, drop a pin on the property, tap Share, and paste the link. Used for 'near Tech Park' searches."
            >
              <div className="flex gap-2">
                <input
                  className="field"
                  placeholder="https://maps.app.goo.gl/…"
                  value={form.mapUrl}
                  onChange={(event) => {
                    set("mapUrl", event.target.value);
                    setPin(null);
                  }}
                />
                <Button type="button" variant="outline" onClick={() => void checkPin()} disabled={!form.mapUrl.trim() || checkingPin}>
                  {checkingPin ? <Loader2 className="size-4 animate-spin" /> : <MapPin className="size-4" />}
                  Check
                </Button>
              </div>
            </Field>
            {pin ? (
              <a
                className="inline-flex items-center gap-1.5 text-sm text-emerald-700 hover:underline"
                href={`https://www.google.com/maps?q=${pin.lat},${pin.lng}`}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin className="size-3.5" />
                Pin found at {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}
                <ExternalLink className="size-3" />
              </a>
            ) : null}
          </Section>

          <Section title="Project and approvals">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Project">
                <input className="field" maxLength={80} {...text("project")} />
              </Field>
              <Field label="Builder">
                <input className="field" maxLength={80} {...text("builder")} />
              </Field>
              <Field label="Possession" hint='"ready" or a month like 2027-06'>
                <input className="field" maxLength={7} {...text("possession")} />
              </Field>
            </div>
            <Field label="Approvals" hint="Separate with commas: RERA number, DTCP approved, CMDA approved.">
              <input className="field" {...text("approvals")} />
            </Field>
          </Section>

          <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-amber-900">
              <Lock className="size-4" />
              Property owner (private)
            </p>
            <p className="text-xs text-amber-800">Only your team sees this. The assistant never knows or shares it.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <input className="field" maxLength={80} {...text("ownerName")} />
              </Field>
              <Field label="Phone">
                <input className="field" maxLength={20} {...text("ownerPhone")} />
              </Field>
            </div>
            <Field label="Notes">
              <input className="field" maxLength={500} {...text("ownerNotes")} />
            </Field>
          </section>

          <Section title="Status">
            <div className="flex flex-wrap gap-2">
              {STATUSES.map((option) => (
                <Chip key={option} selected={form.status === option} onClick={() => set("status", option)}>
                  {STATUS_LABEL[option]}
                </Chip>
              ))}
            </div>
            <p className="text-xs text-slate-500">Customers are offered only Available and On hold listings.</p>
          </Section>

          {listing && editable ? (
            confirmDelete ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/50 p-4">
                <p className="flex-1 text-sm text-rose-900">Delete {listing.code}? This can&apos;t be undone.</p>
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                  Keep it
                </Button>
                <Button variant="destructive" size="sm" onClick={remove}>
                  Delete
                </Button>
              </div>
            ) : (
              <Button variant="ghost" size="sm" className="text-rose-700" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-3.5" />
                Delete listing
              </Button>
            )
          ) : null}
        </fieldset>

        {editable ? (
          <div className="flex items-center justify-end gap-3 border-t bg-slate-50/60 px-5 py-4">
            {listing ? (
              <Link href={`/posts?listing=${listing.id}`} className={cn(buttonVariants({ variant: "outline" }), "mr-auto")}>
                <Camera className="size-4" />
                Post to Instagram
              </Link>
            ) : null}
            <Button variant="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving || uploading}>
              {actions.save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {listing ? "Save" : "Add listing"}
            </Button>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {children}
    </section>
  );
}

function AreaInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: AreaField;
  onChange: (value: AreaField) => void;
}) {
  return (
    <Field label={label}>
      <div className={cn("flex gap-2")}>
        <input
          className="field"
          inputMode="decimal"
          value={value.value}
          onChange={(event) => onChange({ ...value, value: event.target.value })}
        />
        <select
          className="field w-28"
          value={value.unit}
          onChange={(event) => onChange({ ...value, unit: event.target.value as AreaUnit })}
          aria-label={`${label} unit`}
        >
          {AREA_UNITS.map((unit) => (
            <option key={unit} value={unit}>
              {UNIT_LABEL[unit]}
            </option>
          ))}
        </select>
      </div>
    </Field>
  );
}
