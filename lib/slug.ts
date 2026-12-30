/** While typing: lowercase, dashes for anything else, one dash at a time. Keeps a trailing dash. */
export function slugTyping(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 50);
}

/** A finished slug: as typed, without a dash at either end. */
export function slugify(value: string): string {
  return slugTyping(value).replace(/-+$/, "");
}

export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/;
