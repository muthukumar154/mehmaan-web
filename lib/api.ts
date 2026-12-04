import { API_URL } from "./config";

/** An API error with the server's machine-readable code, when it sent one. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null = null,
    readonly body: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ErrorBody {
  message?: string | string[] | { code?: string; message?: string };
  code?: string;
  [key: string]: unknown;
}

/**
 * fetch() against mehmaan-api with the session cookie. Nest wraps object
 * exceptions as `{ message: { code, message } }`; both shapes are unwrapped.
 */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...init.headers,
    },
  });

  if (response.ok) {
    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  const body = (await response.json().catch(() => ({}))) as ErrorBody;
  const nested = typeof body.message === "object" && !Array.isArray(body.message) ? body.message : null;
  const message =
    nested?.message ??
    (Array.isArray(body.message) ? body.message[0] : typeof body.message === "string" ? body.message : null) ??
    response.statusText;
  const code = nested?.code ?? body.code ?? null;

  if (response.status === 401 && typeof window !== "undefined" && !path.startsWith("/api/auth")) {
    // Outside React: a full navigation also drops every cached query.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }
  throw new ApiError(message, response.status, code, { ...body, ...(nested ?? {}) });
}

export function post<T>(path: string, body?: unknown): Promise<T> {
  return api<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) });
}
