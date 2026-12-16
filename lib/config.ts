/** Base URL of mehmaan-api. The browser talks to it directly with cookies. */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);

/**
 * Where the workspace loads an uploaded file from. The API's own links use its
 * public address, which in dev is an ngrok tunnel: on the free plan, browsers
 * get ngrok's warning page there instead of the image. Guests and Meta still
 * use the public link.
 */
export function mediaSrc(url: string): string {
  const path = /^https?:\/\/[^/]+(\/media\/.+)$/.exec(url)?.[1];
  return path ? `${API_URL}${path}` : url;
}
