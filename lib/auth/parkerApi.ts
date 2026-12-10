import { clearSession, getSession, type Session } from "@/lib/auth/sessionStore";

export const PARKER_API_URL =
  process.env.NEXT_PUBLIC_PARKER_API_URL ?? "http://localhost:3002";

export class ApiError extends Error {
  constructor(
    readonly status: number | null,
    readonly code: string | null,
  ) {
    super(`parker-api request failed: ${status ?? "network"} ${code ?? ""}`.trim());
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  authenticated?: boolean;
}

export async function parkerFetch<T>(
  path: string,
  { method = "GET", body, authenticated = true }: RequestOptions = {},
): Promise<T> {
  const token = authenticated ? getSession()?.sessionToken : undefined;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${PARKER_API_URL}/api/v1${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(null, null);
  }

  if (response.status === 401 && authenticated && token) {
    clearSession();
    if (typeof window !== "undefined") window.location.assign("/login");
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(response.status, payload.error ?? null);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

const pendingExchanges = new Map<string, Promise<Session>>();

export function exchangeLoginCode(code: string): Promise<Session> {
  const pending = pendingExchanges.get(code);
  if (pending) return pending;
  const request = parkerFetch<Session>("/auth/exchange", {
    method: "POST",
    body: { code },
    authenticated: false,
  });
  pendingExchanges.set(code, request);
  return request;
}

export function loginHousePlayer(email: string, password: string): Promise<Session> {
  return parkerFetch<Session>("/auth/house-player/login", {
    method: "POST",
    body: { email, password },
    authenticated: false,
  });
}

export interface Me {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export function fetchMe(): Promise<Me> {
  return parkerFetch<Me>("/auth/me");
}

export async function logout(): Promise<void> {
  const token = getSession()?.sessionToken;
  clearSession();
  if (!token) return;
  try {
    await fetch(`${PARKER_API_URL}/api/v1/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      keepalive: true,
    });
  } catch {
    return;
  }
}

export function googleLoginUrl(): string {
  return `${PARKER_API_URL}/api/v1/auth/google`;
}
