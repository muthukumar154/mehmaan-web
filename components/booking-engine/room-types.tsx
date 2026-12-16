"use client";

import {
  ArrowDown,
  ArrowUp,
  BedDouble,
  ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Field, ToggleRow } from "@/components/admin/form";
import { EmptyState, Panel, Pill } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  formatPaise,
  uploadRoomPhoto,
  useBookingEngineActions,
  type BookingEngineView,
  type RoomPhoto,
  type RoomTypeInput,
  type RoomTypeView,
} from "@/lib/booking-engine";
import { NumberInput } from "./manager";

type Editing = { mode: "new" } | { mode: "edit"; roomType: RoomTypeView } | null;

export function RoomTypesSection({
  slug,
  view,
  platformAdmin,
}: {
  slug: string;
  view: BookingEngineView;
  platformAdmin: boolean;
}) {
  const [editing, setEditing] = useState<Editing>(null);
  const actions = useBookingEngineActions(slug);
  const canAdd = platformAdmin && view.roomTypes.length < view.limits.roomTypes;

  function move(index: number, delta: number) {
    const ids = view.roomTypes.map((r) => r.id);
    const target = index + delta;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    actions.reorderRoomTypes.mutate(ids, { onError: (error) => toast.error(error.message) });
  }

  return (
    <Panel
      title="Room types"
      description="What guests can book: photos, who fits in the room and how many rooms of each type you have."
      action={
        canAdd ? (
          <Button size="sm" onClick={() => setEditing({ mode: "new" })}>
            <Plus className="size-4" />
            Add room type
          </Button>
        ) : null
      }
    >
      {view.roomTypes.length === 0 ? (
        <div className="p-8">
          <EmptyState
            icon={BedDouble}
            title="No room types yet"
            description={
              platformAdmin
                ? "Add the hotel's first room type: its photos, how many guests fit and how many rooms there are."
                : "Mehmaan sets up your room types. Ask your account manager to add them."
            }
          />
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {view.roomTypes.map((roomType, index) => {
            const plans = view.ratePlans.filter((p) => p.roomTypeId === roomType.id && p.active);
            const from = plans.length ? Math.min(...plans.map((p) => p.basePrice)) : null;
            return (
              <li key={roomType.id} className="flex items-center gap-4 px-5 py-4">
                {roomType.photos[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={roomType.photos[0].url} alt="" className="size-16 shrink-0 rounded-xl object-cover ring-1 ring-slate-200" />
                ) : (
                  <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-amber-50 text-[10px] font-medium text-amber-700 ring-1 ring-amber-200">
                    No photo
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                    {roomType.name}
                    {!roomType.active ? <Pill>Off</Pill> : null}
                    {plans.length === 0 ? <Pill tone="amber">No active rate plan</Pill> : null}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                    <span>
                      {roomType.totalUnits} room{roomType.totalUnits === 1 ? "" : "s"}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="size-3" />
                      Up to {roomType.maxAdults} adult{roomType.maxAdults === 1 ? "" : "s"}
                      {roomType.maxChildren ? `, ${roomType.maxChildren} child${roomType.maxChildren === 1 ? "" : "ren"}` : ""} ·{" "}
                      {roomType.maxOccupancy} max
                    </span>
                    <span>{roomType.photos.length} photo{roomType.photos.length === 1 ? "" : "s"}</span>
                    {from != null ? <span>from {formatPaise(from)}/night</span> : null}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button size="icon-xs" variant="ghost" aria-label="Move up" disabled={index === 0} onClick={() => move(index, -1)}>
                    <ArrowUp />
                  </Button>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    aria-label="Move down"
                    disabled={index === view.roomTypes.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditing({ mode: "edit", roomType })}>
                    <Pencil className="size-3.5" />
                    Edit
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <RoomTypeSheet
        key={editing?.mode === "edit" ? editing.roomType.id : editing ? "new" : "closed"}
        slug={slug}
        editing={editing}
        maxPhotos={view.limits.photos}
        platformAdmin={platformAdmin}
        onClose={() => setEditing(null)}
      />
    </Panel>
  );
}

function blank(): RoomTypeInput & { photos: RoomPhoto[] } {
  return {
    name: "",
    description: null,
    photoFileIds: [],
    photos: [],
    baseOccupancy: 2,
    maxAdults: 2,
    maxChildren: 1,
    maxOccupancy: 3,
    totalUnits: 1,
    bedType: null,
    sizeSqft: null,
    amenities: [],
    active: true,
  };
}

function RoomTypeSheet({
  slug,
  editing,
  maxPhotos,
  platformAdmin,
  onClose,
}: {
  slug: string;
  editing: Editing;
  maxPhotos: number;
  platformAdmin: boolean;
  onClose: () => void;
}) {
  const existing = editing?.mode === "edit" ? editing.roomType : null;
  const actions = useBookingEngineActions(slug);
  const [form, setForm] = useState(() => (existing ? { ...existing, photoFileIds: existing.photos.map((p) => p.fileId) } : blank()));
  const [amenities, setAmenities] = useState(existing?.amenities.join(", ") ?? "");
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const saving = actions.createRoomType.isPending || actions.updateRoomType.isPending;

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (form.photos.length >= maxPhotos) {
          toast.error(`At most ${maxPhotos} photos per room type.`);
          break;
        }
        const photo = await uploadRoomPhoto(slug, file);
        setForm((f) => ({ ...f, photos: [...f.photos, photo] }));
      }
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  function movePhoto(index: number, delta: number) {
    setForm((f) => {
      const photos = [...f.photos];
      const target = index + delta;
      if (target < 0 || target >= photos.length) return f;
      [photos[index], photos[target]] = [photos[target], photos[index]];
      return { ...f, photos };
    });
  }

  function save() {
    const payload: RoomTypeInput = {
      name: form.name.trim(),
      description: form.description?.trim() || null,
      photoFileIds: form.photos.map((p) => p.fileId),
      baseOccupancy: form.baseOccupancy,
      maxAdults: form.maxAdults,
      maxChildren: form.maxChildren,
      maxOccupancy: form.maxOccupancy,
      totalUnits: form.totalUnits,
      bedType: form.bedType?.trim() || null,
      sizeSqft: form.sizeSqft,
      amenities: amenities
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean),
      active: form.active,
    };
    const done = {
      onSuccess: () => {
        toast.success(existing ? "Room type saved" : "Room type added");
        onClose();
      },
      onError: (error: Error) => toast.error(error.message),
    };
    if (existing) actions.updateRoomType.mutate({ id: existing.id, patch: payload }, done);
    else actions.createRoomType.mutate(payload, done);
  }

  function remove() {
    if (!existing) return;
    actions.deleteRoomType.mutate(existing.id, {
      onSuccess: () => {
        toast.success("Room type deleted");
        onClose();
      },
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <Sheet open={editing !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-xl">
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle className="text-lg">{existing ? `Edit ${existing.name}` : "Add room type"}</SheetTitle>
          <SheetDescription>Guests see the photos, description and amenities when they choose a room.</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <Field label="Name">
            <input className="field" value={form.name} maxLength={60} placeholder="e.g. Deluxe King" onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Description" hint="A sentence or two: view, size, what makes it special.">
            <textarea
              className="field min-h-24"
              maxLength={1000}
              value={form.description ?? ""}
              onChange={(e) => set("description", e.target.value)}
            />
          </Field>

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-700">
                Photos{" "}
                <span className="font-normal text-slate-500">
                  ({form.photos.length}/{maxPhotos}, JPEG or PNG up to 5 MB; the first is the cover)
                </span>
              </p>
              <Button size="sm" variant="outline" onClick={() => input.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                Upload
              </Button>
              <input ref={input} type="file" accept="image/jpeg,image/png" multiple hidden onChange={(e) => void upload(e.target.files)} />
            </div>
            {form.photos.length === 0 ? (
              <p className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 px-3 py-6 text-xs text-slate-500">
                <ImageIcon className="size-4" />
                No photos yet. Rooms with photos get far more bookings.
              </p>
            ) : (
              <ul className="grid grid-cols-3 gap-2">
                {form.photos.map((photo, index) => (
                  <li key={photo.fileId} className="group relative overflow-hidden rounded-lg ring-1 ring-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.url} alt="" className="aspect-[4/3] w-full object-cover" />
                    {index === 0 ? (
                      <span className="absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white">Cover</span>
                    ) : null}
                    <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/60 p-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                      <span className="flex gap-1">
                        <Button size="icon-xs" variant="secondary" aria-label="Move earlier" disabled={index === 0} onClick={() => movePhoto(index, -1)}>
                          <ArrowUp className="-rotate-90" />
                        </Button>
                        <Button
                          size="icon-xs"
                          variant="secondary"
                          aria-label="Move later"
                          disabled={index === form.photos.length - 1}
                          onClick={() => movePhoto(index, 1)}
                        >
                          <ArrowDown className="-rotate-90" />
                        </Button>
                      </span>
                      <Button
                        size="icon-xs"
                        variant="secondary"
                        aria-label="Remove photo"
                        onClick={() => set("photos", form.photos.filter((p) => p.fileId !== photo.fileId))}
                      >
                        <X />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Number of rooms" hint="How many rooms of this type you sell.">
              <NumberInput value={form.totalUnits} min={1} max={500} onChange={(v) => set("totalUnits", v)} />
            </Field>
            <Field label="Guests included in the price" hint="Extra adults beyond this pay the extra-adult rate.">
              <NumberInput value={form.baseOccupancy} min={1} max={12} onChange={(v) => set("baseOccupancy", v)} />
            </Field>
            <Field label="Maximum adults">
              <NumberInput value={form.maxAdults} min={1} max={12} onChange={(v) => set("maxAdults", v)} />
            </Field>
            <Field label="Maximum children">
              <NumberInput value={form.maxChildren} min={0} max={6} onChange={(v) => set("maxChildren", v)} />
            </Field>
            <Field label="Maximum guests in total" hint="Adults and children together.">
              <NumberInput value={form.maxOccupancy} min={1} max={16} onChange={(v) => set("maxOccupancy", v)} />
            </Field>
            <Field label="Room size (sq ft)" hint="Optional.">
              <input
                className="field"
                inputMode="numeric"
                value={form.sizeSqft ?? ""}
                onChange={(e) => {
                  const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
                  set("sizeSqft", Number.isFinite(n) ? n : null);
                }}
              />
            </Field>
            <Field label="Bed" hint="Optional, e.g. King bed or 2 single beds." className="sm:col-span-2">
              <input className="field" maxLength={60} value={form.bedType ?? ""} onChange={(e) => set("bedType", e.target.value)} />
            </Field>
          </div>

          <Field label="Amenities" hint="Separated by commas, e.g. Air conditioning, Balcony, Mountain view, Free Wi-Fi.">
            <input className="field" value={amenities} onChange={(e) => setAmenities(e.target.value)} />
          </Field>

          <div className="rounded-xl border border-slate-200">
            <ToggleRow
              title="Bookable"
              description="Off: guests don't see this room type. Existing bookings stay."
              checked={form.active}
              onChange={(v) => set("active", v)}
            />
          </div>

          {existing && platformAdmin ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
              {confirmDelete ? (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="flex-1 text-sm text-rose-900">Delete {existing.name}, its rate plans and its prices?</p>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                    Keep it
                  </Button>
                  <Button variant="destructive" size="sm" onClick={remove} disabled={actions.deleteRoomType.isPending}>
                    Delete
                  </Button>
                </div>
              ) : (
                <Button variant="ghost" size="sm" className="text-rose-700" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="size-3.5" />
                  Delete room type
                </Button>
              )}
            </div>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 border-t bg-slate-50/60 px-6 py-4">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || uploading || form.name.trim().length < 2}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {existing ? "Save changes" : "Add room type"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
