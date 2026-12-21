"use client";

import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Field, ToggleRow } from "@/components/admin/form";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { byGroup, fullTypeName, useProductActions, type ProductSetup, type ProductType } from "@/lib/products";
import { Chip } from "./chip";

const LETTERS = ["S", "M", "L", "XL", "XXL", "3XL"];

/** What the shop sells: ready-made types to switch on, and its own. */
export function ProductTypesSheet({
  slug,
  setup,
  onClose,
}: {
  slug: string;
  setup: ProductSetup;
  onClose: () => void;
}) {
  const [editing, setEditing] = useState<ProductType | "new" | null>(null);
  const { switchType } = useProductActions(slug);
  const own = setup.types.filter((type) => type.custom);
  const ready = byGroup(setup.types.filter((type) => !type.custom));

  function toggle(type: ProductType, enabled: boolean) {
    switchType.mutate({ id: type.id, enabled }, { onError: (error) => toast.error(error.message) });
  }

  const row = (type: ProductType) => (
    <li key={type.id} className="flex items-center gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">{type.label}</p>
        <p className="truncate text-xs text-slate-500">
          {type.prefix}-101 · {type.sizes.join(", ")}
          {type.products ? ` · ${type.products} product${type.products === 1 ? "" : "s"}` : ""}
        </p>
      </div>
      {type.custom ? (
        <Button size="icon-sm" variant="ghost" aria-label={`Edit ${type.label}`} onClick={() => setEditing(type)}>
          <Pencil />
        </Button>
      ) : null}
      <Switch
        checked={type.enabled}
        disabled={switchType.isPending}
        aria-label={`Sell ${fullTypeName(type).toLowerCase()}`}
        onCheckedChange={(on) => toggle(type, on)}
      />
    </li>
  );

  return (
    <Sheet open onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b px-5 py-4 pr-14">
          <SheetTitle className="text-lg">Product types</SheetTitle>
          <SheetDescription>
            Switch on what you sell. Products of a type you switch off stay on sale; you just can&apos;t add new ones.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {ready.map((group) => (
            <section key={group.label} className="space-y-2">
              <h3 className="text-sm font-medium text-slate-700">{group.label}</h3>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">{group.types.map(row)}</ul>
            </section>
          ))}

          <section className="space-y-2">
            <h3 className="text-sm font-medium text-slate-700">Your own types</h3>
            {own.length ? (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">{own.map(row)}</ul>
            ) : (
              <p className="text-xs text-slate-500">Sell something that isn&apos;t listed? Make a type for it.</p>
            )}
            {editing ? (
              <OwnTypeForm
                key={editing === "new" ? "new" : editing.id}
                slug={slug}
                setup={setup}
                type={editing === "new" ? null : editing}
                onDone={() => setEditing(null)}
              />
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={own.length >= setup.limits.ownTypes}
                onClick={() => setEditing("new")}
              >
                <Plus className="size-3.5" />
                Add your own type
              </Button>
            )}
          </section>
        </div>

        <div className="flex justify-end border-t bg-slate-50/60 px-5 py-4">
          <Button onClick={onClose}>Done</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** "Belt" → BEL, or other letters of the name when another type has those. */
function suggestPrefix(name: string, taken: Set<string>): string {
  const letters = name.toUpperCase().replace(/[^A-Z]/g, "");
  if (letters.length < 2) return "";
  const options = [letters.slice(0, 3), letters.slice(0, 4), letters.slice(0, 5)];
  for (let last = 3; last < letters.length; last++) options.push(letters.slice(0, 2) + letters[last]);
  return options.find((option) => !taken.has(option)) ?? "";
}

function OwnTypeForm({
  slug,
  setup,
  type,
  onDone,
}: {
  slug: string;
  setup: ProductSetup;
  type: ProductType | null;
  onDone: () => void;
}) {
  const { saveType, removeType } = useProductActions(slug);
  const [name, setName] = useState(type?.label ?? "");
  const [prefix, setPrefix] = useState(type?.prefix ?? "");
  const [prefixTouched, setPrefixTouched] = useState(type !== null);
  const [sizes, setSizes] = useState<string[]>(type?.sizes ?? ["Free size"]);
  const [other, setOther] = useState("");
  const [chart, setChart] = useState(type?.chart ?? false);
  const [confirming, setConfirming] = useState(false);
  const busy = saveType.isPending || removeType.isPending;

  const taken = new Set(setup.types.filter((item) => item.id !== type?.id).map((item) => item.prefix));
  const offered = ["Free size", ...LETTERS, ...sizes.filter((size) => size !== "Free size" && !LETTERS.includes(size))];
  // A size still being typed counts, so Save never drops it.
  const typed = other
    .split(",")
    .map((size) => size.trim())
    .filter((size) => size && !sizes.some((item) => item.toLowerCase() === size.toLowerCase()));
  const allSizes = [...sizes, ...typed];

  const problem =
    name.trim().length < 2
      ? "Give the type a name."
      : prefix.length < 2
        ? "Enter 2 to 5 letters for the code."
        : taken.has(prefix)
          ? `${prefix} is used by another type.`
          : allSizes.length
            ? null
            : "Pick at least one size.";

  function addTyped() {
    setOther("");
    if (typed.length) setSizes(allSizes);
  }

  function save() {
    saveType.mutate(
      { id: type?.id ?? null, input: { name: name.trim(), prefix, sizes: allSizes, chart } },
      {
        onSuccess: () => {
          toast.success(type ? `${name.trim()} saved` : `${name.trim()} added and switched on`);
          onDone();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function remove() {
    if (!type) return;
    removeType.mutate(type.id, {
      onSuccess: () => {
        toast.success(`${type.label} deleted`);
        onDone();
      },
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <div className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/30 p-4">
      <div className="grid grid-cols-[1fr_7rem] gap-3">
        <Field label="Name">
          <input
            className="field"
            value={name}
            maxLength={40}
            autoFocus
            placeholder="e.g. Belt"
            onChange={(event) => {
              setName(event.target.value);
              if (!prefixTouched) setPrefix(suggestPrefix(event.target.value, taken));
            }}
          />
        </Field>
        <Field label="Code letters">
          <input
            className="field uppercase placeholder:normal-case"
            value={prefix}
            maxLength={5}
            placeholder="BEL"
            onChange={(event) => {
              setPrefixTouched(true);
              setPrefix(event.target.value.toUpperCase().replace(/[^A-Z]/g, ""));
            }}
          />
        </Field>
      </div>
      <p className="-mt-2 text-xs text-slate-500">
        {type?.products ? "New letters are used for new products only." : `Products get codes like ${prefix || "BEL"}-101.`}
      </p>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium text-slate-700">Sizes to offer</legend>
        <div className="flex flex-wrap items-center gap-2">
          {offered.map((size) => (
            <Chip
              key={size}
              selected={sizes.includes(size)}
              onClick={() =>
                setSizes(sizes.includes(size) ? sizes.filter((item) => item !== size) : [...sizes, size])
              }
            >
              {size}
            </Chip>
          ))}
          <input
            className="field w-40!"
            value={other}
            maxLength={120}
            placeholder="Others: 28, 30, 32"
            aria-label="Other sizes"
            onChange={(event) => setOther(event.target.value)}
            onBlur={addTyped}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              addTyped();
            }}
          />
        </div>
      </fieldset>
      <div className="rounded-xl border border-slate-200 bg-white">
        <ToggleRow
          title="Sizes follow body measurements"
          description="On: you get a size chart, so the assistant can answer “bust 40”."
          checked={chart}
          onChange={setChart}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {type ? (
          type.products ? (
            <p className="flex-1 text-xs text-slate-500">Can&apos;t be deleted while products use it.</p>
          ) : confirming ? (
            <span className="flex flex-1 items-center gap-2 text-sm text-rose-900">
              Delete this type?
              <Button size="sm" variant="destructive" disabled={busy} onClick={remove}>
                Delete
              </Button>
            </span>
          ) : (
            <span className="flex-1">
              <Button size="sm" variant="ghost" className="text-rose-700" onClick={() => setConfirming(true)}>
                <Trash2 className="size-3.5" />
                Delete
              </Button>
            </span>
          )
        ) : (
          <p className="min-w-0 flex-1 text-xs text-slate-500" role="status">
            {problem}
          </p>
        )}
        <Button size="sm" variant="ghost" disabled={busy} onClick={onDone}>
          Cancel
        </Button>
        <Button size="sm" disabled={busy || problem !== null} title={problem ?? undefined} onClick={save}>
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
          {type ? "Save" : "Add type"}
        </Button>
      </div>
    </div>
  );
}
