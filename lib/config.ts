/** Base URL of mehmaan-api. The browser talks to it directly with cookies. */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);
