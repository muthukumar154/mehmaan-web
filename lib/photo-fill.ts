import type { PhotoDetails, Product, ProductInput, ProductType } from "./products";

/** One empty detail that a photo can fill. */
export interface FillChange {
  id: string;
  label: string;
  value: string;
}

/** What is empty and could come from photos. Price, stock and the name never do. */
export function missingDetails(product: Product, type: ProductType | undefined): string[] {
  const missing: string[] = [];
  if (!product.description) missing.push("description");
  for (const field of type?.fields ?? []) {
    if (!product.attributes[field.key]) missing.push(field.label.toLowerCase());
  }
  if (product.photos.some((photo) => !photo.colour) && colourNames(product).length > 1) missing.push("photo colours");
  return missing;
}

const colourNames = (product: Product) => [...new Set(product.variants.map((variant) => variant.colour).filter(Boolean))];

/** The suggestions for empty places only; what the owner wrote always stays. */
export function fillChanges(product: Product, type: ProductType | undefined, seen: PhotoDetails): FillChange[] {
  const changes: FillChange[] = [];
  if (!product.description && seen.description) {
    changes.push({ id: "description", label: "Description", value: seen.description });
  }
  for (const field of type?.fields ?? []) {
    const value = seen.attributes[field.key];
    if (value && !product.attributes[field.key]) {
      changes.push({ id: `detail:${field.key}`, label: field.label, value });
    }
  }
  // Only the product's own colours: a new colour needs its sizes, in the form.
  const own = new Map(colourNames(product).map((colour) => [colour.toLowerCase(), colour]));
  if (own.size > 1) {
    product.photos.forEach((photo, index) => {
      const mark = seen.photoColours.find((item) => item.fileId === photo.fileId);
      const colour = mark ? own.get(mark.colour.trim().toLowerCase()) : undefined;
      if (!photo.colour && colour) {
        changes.push({ id: `colour:${photo.fileId}`, label: `Photo ${index + 1} colour`, value: colour });
      }
    });
  }
  return changes;
}

/** The patch for the chosen suggestions. */
export function fillPatch(product: Product, chosen: FillChange[]): Partial<ProductInput> {
  const patch: Partial<ProductInput> = {};
  const description = chosen.find((change) => change.id === "description");
  if (description) patch.description = description.value;
  const details = chosen.filter((change) => change.id.startsWith("detail:"));
  if (details.length) {
    patch.attributes = {
      ...product.attributes,
      ...Object.fromEntries(details.map((change) => [change.id.slice("detail:".length), change.value])),
    };
  }
  const colours = chosen.filter((change) => change.id.startsWith("colour:"));
  if (colours.length) {
    const marked = product.photos.flatMap((photo) => (photo.colour ? [{ fileId: photo.fileId, colour: photo.colour }] : []));
    patch.photoColours = [
      ...marked,
      ...colours.map((change) => ({ fileId: change.id.slice("colour:".length), colour: change.value })),
    ];
  }
  return patch;
}
