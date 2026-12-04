import { createAuthClient } from "better-auth/react";
import { API_URL } from "./config";

/** Better Auth lives on the API at /api/auth; the session is a cookie there. */
export const authClient = createAuthClient({
  baseURL: API_URL,
  basePath: "/api/auth",
  fetchOptions: { credentials: "include" },
});
