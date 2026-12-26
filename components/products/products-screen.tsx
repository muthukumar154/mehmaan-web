"use client";

import {
  Camera,
  FileSpreadsheet,
  ImageIcon,
  Images,
  ImageUp,
  Loader2,
  Pencil,
  Plus,
  Search,
  Shirt,
  Sparkles,
  Tags,
} from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { toast } from "sonner";
import { useHotel } from "@/components/shell/hotel-context";
import { canManage, EmptyState, PageBody, PageHeader, Panel, Pill } from "@/components/shell/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { mediaSrc } from "@/lib/config";
import { useChannels } from "@/lib/workspace";
import { formatPaise } from "@/lib/booking-engine";
import {
  byColour,
  byGroup,
  isAvailable,
  useProductActions,
  useProducts,
  useProductSetup,
  useSearchStatus,
  type Product,
  type ProductFilters,
  type StockChange,
  type Variant,
} from "@/lib/products";
import { cn } from "@/lib/utils";
import { BulkPhotosSheet } from "./bulk-photos-sheet";
import { FillDetailsSheet } from "./fill-details-sheet";
import { FindByPhotoSheet } from "./find-by-photo-sheet";
import { ImportSheet } from "./import-sheet";
import { InstagramImportSheet } from "./instagram-import-sheet";
import { ProductSheet } from "./product-sheet";
import { ProductTypesSheet } from "./product-types-sheet";

export function ProductsScreen() {
  const { hotel: shop } = useHotel();
  const owner = canManage(shop.role);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Omit<ProductFilters, "q">>({ type: "", stock: "", page: 1 });
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [choosingTypes, setChoosingTypes] = useState(false);
  const [importing, setImporting] = useState(false);
  const [addingPhotos, setAddingPhotos] = useState(false);
  const [fromInstagram, setFromInstagram] = useState(false);
  const [filling, setFilling] = useState(false);
  const [findingByPhoto, setFindingByPhoto] = useState(false);
  const searchStatus = useSearchStatus(shop.slug);
  const photoSearch = Boolean(searchStatus.data?.photos?.enabled && searchStatus.data.photos.products);
  const [countingId, setCountingId] = useState<string | null>(null);
  const q = useDeferredValue(search);
  const { data, isPending, error } = useProducts(shop.slug, { ...filters, q });
  const setup = useProductSetup(shop.slug).data;
  const channels = useChannels(shop.slug, owner).data;
  const instagramReady = Boolean(channels?.instagram.enabled && channels.instagram.credentials);

  const products = data?.products ?? [];
  const filtered = Boolean(q.trim() || filters.type || filters.stock);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const filter = (change: Partial<typeof filters>) => setFilters((now) => ({ ...now, page: 1, ...change }));
  const add = (
    <Button size="lg" disabled={!setup} onClick={() => setEditing("new")}>
      <Plus className="size-4" />
      Add product
    </Button>
  );

  return (
    <PageBody>
      <PageHeader
        title="Products"
        description={
          owner
            ? "Your assistant answers price, size and stock questions from this list. Tap a size to mark it sold out."
            : "Tap a size to mark it sold out or back in stock. Only the owner can change products and prices."
        }
        actions={
          owner ? (
            <>
              <Button size="lg" variant="outline" disabled={!setup} onClick={() => setChoosingTypes(true)}>
                <Tags className="size-4" />
                Product types
              </Button>
              <Button size="lg" variant="outline" disabled={!setup} onClick={() => setImporting(true)}>
                <FileSpreadsheet className="size-4" />
                Import
              </Button>
              {instagramReady ? (
                <Button size="lg" variant="outline" disabled={!setup} onClick={() => setFromInstagram(true)}>
                  <Camera className="size-4" />
                  From Instagram
                </Button>
              ) : channels ? (
                <Link
                  href="/channels"
                  title="Connect Instagram to import your posts"
                  className={buttonVariants({ size: "lg", variant: "outline" })}
                >
                  <Camera className="size-4" />
                  Connect Instagram
                </Link>
              ) : null}
              {products.some((product) => product.photos.length) ? (
                <Button size="lg" variant="outline" disabled={!setup} onClick={() => setFilling(true)}>
                  <Sparkles className="size-4" />
                  Fill details
                </Button>
              ) : null}
              {data?.shopTotal ? (
                <Button size="lg" variant="outline" onClick={() => setAddingPhotos(true)}>
                  <Images className="size-4" />
                  Add photos
                </Button>
              ) : null}
              {add}
            </>
          ) : null
        }
      />

      {data?.shopTotal ? <SearchState slug={shop.slug} /> : null}

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            className="field pl-9!"
            placeholder="Search code, name or colour"
            aria-label="Search products"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              filter({});
            }}
          />
        </div>
        {photoSearch ? (
          <Button variant="outline" className="h-auto" onClick={() => setFindingByPhoto(true)}>
            <ImageUp className="size-4" />
            Find by photo
          </Button>
        ) : null}
        <select
          className="field w-auto!"
          aria-label="Type"
          value={filters.type}
          onChange={(event) => filter({ type: event.target.value })}
        >
          <option value="">All types</option>
          {byGroup(setup?.types.filter((type) => type.enabled || type.products) ?? []).map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.types.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <select
          className="field w-auto!"
          aria-label="Stock"
          value={filters.stock}
          onChange={(event) => filter({ stock: event.target.value as ProductFilters["stock"] })}
        >
          <option value="">Any stock</option>
          <option value="in">In stock</option>
          <option value="out">Sold out</option>
        </select>
      </div>

      <Panel>
        {error && !data ? (
          <p className="p-6 text-sm text-destructive">{error.message}</p>
        ) : isPending ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-20" />
            ))}
          </div>
        ) : products.length ? (
          <ul className="divide-y divide-slate-100">
            {products.map((product) => (
              <ProductRow
                key={product.id}
                slug={shop.slug}
                product={product}
                onEdit={owner ? () => setEditing(product) : null}
                onCount={() => setCountingId(product.id)}
              />
            ))}
          </ul>
        ) : filtered && data?.shopTotal ? (
          <EmptyState icon={Search} title="No products match" description="Try another word or clear the filters." />
        ) : (
          <EmptyState
            icon={Shirt}
            title="No products yet"
            description={
              owner
                ? "Add your first product with a photo, price and sizes. Customers can then ask about it by its code."
                : "The shop owner hasn't added any products yet."
            }
            action={owner ? add : null}
          />
        )}
      </Panel>

      {pages > 1 ? (
        <div className="flex items-center justify-center gap-3 text-sm text-slate-600">
          <Button variant="outline" disabled={filters.page <= 1} onClick={() => filter({ page: filters.page - 1 })}>
            Previous
          </Button>
          Page {filters.page} of {pages}
          <Button variant="outline" disabled={filters.page >= pages} onClick={() => filter({ page: filters.page + 1 })}>
            Next
          </Button>
        </div>
      ) : null}

      {setup && editing ? (
        <ProductSheet
          key={editing === "new" ? "new" : editing.id}
          slug={shop.slug}
          setup={setup}
          product={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {setup && importing ? (
        <ImportSheet
          slug={shop.slug}
          setup={setup}
          onClose={() => setImporting(false)}
          onPhotos={() => {
            setImporting(false);
            setAddingPhotos(true);
          }}
        />
      ) : null}
      {setup && filling ? (
        <FillDetailsSheet slug={shop.slug} setup={setup} products={products} onClose={() => setFilling(false)} />
      ) : null}
      {findingByPhoto ? <FindByPhotoSheet slug={shop.slug} onClose={() => setFindingByPhoto(false)} /> : null}
      {setup && fromInstagram ? (
        <InstagramImportSheet slug={shop.slug} setup={setup} onClose={() => setFromInstagram(false)} />
      ) : null}
      {addingPhotos ? <BulkPhotosSheet slug={shop.slug} onClose={() => setAddingPhotos(false)} /> : null}
      {setup && choosingTypes ? (
        <ProductTypesSheet slug={shop.slug} setup={setup} onClose={() => setChoosingTypes(false)} />
      ) : null}
      <StockSheet
        slug={shop.slug}
        product={products.find((product) => product.id === countingId) ?? null}
        onClose={() => setCountingId(null)}
      />
    </PageBody>
  );
}

function useStock(slug: string, productId: string) {
  const { setStock } = useProductActions(slug);
  return {
    pending: setStock.isPending,
    change: (change: StockChange) =>
      setStock.mutate({ id: productId, changes: [change] }, { onError: (error) => toast.error(error.message) }),
  };
}

function ProductRow({
  slug,
  product,
  onEdit,
  onCount,
}: {
  slug: string;
  product: Product;
  onEdit: (() => void) | null;
  onCount: () => void;
}) {
  const stock = useStock(slug, product.id);
  const soldOut = !product.variants.some(isAvailable);

  return (
    <li className="flex gap-4 p-4 sm:px-5">
      {product.photos[0] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={mediaSrc(product.photos[0].url)}
          alt=""
          loading="lazy"
          className="h-24 w-18 shrink-0 rounded-xl object-cover ring-1 ring-slate-200"
        />
      ) : (
        <span className="grid h-24 w-18 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-400 ring-1 ring-slate-200">
          <ImageIcon className="size-5" />
          <span className="sr-only">No photo</span>
        </span>
      )}
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-slate-900">
              {product.name}
              {soldOut ? <Pill tone="rose">Sold out</Pill> : null}
              {product.active ? null : <Pill>Hidden</Pill>}
            </p>
            <p className="mt-0.5 text-sm text-slate-600">
              <span className="font-mono text-xs text-slate-500">{product.code}</span>
              {" · "}
              {product.offerPrice === null ? (
                formatPaise(product.price)
              ) : (
                <>
                  {formatPaise(product.offerPrice)} <s className="text-slate-400">{formatPaise(product.price)}</s>
                </>
              )}
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={onCount}>
            Pieces
          </Button>
          {onEdit ? (
            <Button size="sm" variant="outline" onClick={onEdit} aria-label={`Edit ${product.name}`}>
              <Pencil className="size-3.5" />
              Edit
            </Button>
          ) : null}
        </div>
        {byColour(product.variants).map((group) => (
          <div key={group.colour} className="flex flex-wrap items-center gap-1.5">
            {group.colour ? <span className="mr-1 text-xs text-slate-500">{group.colour}</span> : null}
            {group.variants.map((variant) => (
              <SizeSwitch
                key={variant.id}
                variant={variant}
                disabled={stock.pending}
                onToggle={() => stock.change({ variantId: variant.id, inStock: !isAvailable(variant) })}
              />
            ))}
          </div>
        ))}
      </div>
    </li>
  );
}

function SizeSwitch({ variant, disabled, onToggle }: { variant: Variant; disabled: boolean; onToggle: () => void }) {
  const available = isAvailable(variant);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={available}
      aria-label={`${[variant.colour, variant.size].filter(Boolean).join(" ")} in stock`}
      title={available ? "In stock. Tap to mark sold out." : "Sold out. Tap to mark in stock."}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "min-h-8 min-w-9 rounded-lg px-2.5 text-xs font-medium ring-1 transition disabled:opacity-60",
        available
          ? "bg-emerald-50 text-emerald-800 ring-emerald-200 hover:bg-emerald-100"
          : "bg-slate-50 text-slate-400 line-through ring-slate-200 hover:bg-slate-100",
      )}
    >
      {variant.size}
      {available && variant.count !== null ? <span className="ml-1 font-normal opacity-70">({variant.count})</span> : null}
    </button>
  );
}

/** Every size with its switch and, for shops that count, its number of pieces. */
function StockSheet({ slug, product, onClose }: { slug: string; product: Product | null; onClose: () => void }) {
  return (
    <Sheet open={product !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        {product ? (
          <>
            <SheetHeader className="border-b px-6 py-5 pr-14">
              <SheetTitle className="text-lg">Stock of {product.name}</SheetTitle>
              <SheetDescription>
                Counting pieces is optional. Customers are told how many are left only at 3 or fewer. Changes are saved
                as you make them.
              </SheetDescription>
            </SheetHeader>
            <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto px-6">
              {product.variants.map((variant) => (
                <StockRow key={variant.id} slug={slug} productId={product.id} variant={variant} />
              ))}
            </ul>
            <div className="flex justify-end border-t bg-slate-50/60 px-6 py-4">
              <Button onClick={onClose}>Done</Button>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function StockRow({ slug, productId, variant }: { slug: string; productId: string; variant: Variant }) {
  const stock = useStock(slug, productId);
  const saved = variant.count === null ? "" : String(variant.count);
  // Null until typed in, so a change made elsewhere still shows.
  const [typed, setTyped] = useState<string | null>(null);
  const name = [variant.colour, variant.size].filter(Boolean).join(" · ");

  function saveCount() {
    if (typed !== null && typed !== saved) {
      stock.change({ variantId: variant.id, count: typed === "" ? null : Number(typed) });
    }
    setTyped(null);
  }

  return (
    <li className="flex items-center gap-4 py-3">
      <span className="min-w-0 flex-1 text-sm font-medium text-slate-800">{name}</span>
      {stock.pending ? <Loader2 className="size-4 animate-spin text-slate-400" /> : null}
      <input
        className="field w-24!"
        inputMode="numeric"
        maxLength={4}
        placeholder="Pieces"
        aria-label={`Pieces of ${name}`}
        value={typed ?? saved}
        onChange={(event) => setTyped(event.target.value.replace(/\D/g, ""))}
        onBlur={saveCount}
        onKeyDown={(event) => (event.key === "Enter" ? event.currentTarget.blur() : null)}
      />
      <Switch
        checked={isAvailable(variant)}
        disabled={stock.pending}
        aria-label={`${name} in stock`}
        onCheckedChange={(inStock) => stock.change({ variantId: variant.id, inStock })}
      />
    </li>
  );
}

/** Whether customers can already find new and changed products by what they describe. */
function SearchState({ slug }: { slug: string }) {
  const { data } = useSearchStatus(slug);
  if (!data?.products) return null;
  const updating = data.ready < data.products;
  const photos = data.photos?.enabled && data.photos.products ? data.photos : null;
  const photosOffline = photos?.online === false;
  const photosUpdating = photos && !photosOffline ? photos.ready < photos.products : false;
  return (
    <div className="space-y-1.5">
      <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <Pill tone={updating ? "amber" : "emerald"}>
          {updating ? <Loader2 className="size-3 animate-spin" aria-hidden /> : null}
          {updating ? "Updating search…" : "Search ready"}
        </Pill>
        {updating
          ? `${data.ready} of ${data.products} products ready. Customers can still find them by name and code.`
          : "Customers can find products by what they describe, like “something for a wedding”."}
      </p>
      {photos && photosOffline ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <Pill tone="rose">Photo search offline</Pill>
          The photo reader is not answering. Customers who send a photo are asked for the
          product code until it is back; new photos are read then.
        </p>
      ) : photos ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <Pill tone={photosUpdating ? "amber" : "emerald"}>
            {photosUpdating ? <Loader2 className="size-3 animate-spin" aria-hidden /> : null}
            {photosUpdating ? "Reading photos…" : "Photo search ready"}
          </Pill>
          {photosUpdating
            ? `${photos.ready} of ${photos.products} products' photos ready for photo search.`
            : "Customers can send a photo or screenshot and get the matching product."}
        </p>
      ) : null}
    </div>
  );
}
