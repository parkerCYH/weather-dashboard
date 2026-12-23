import { ApiError } from "@/lib/apiError";
import { rememberReturnPath } from "@/lib/auth/returnPath";

interface RequestOptions {
  method?: string;
  body?: unknown;
}

export async function weatherFetch<T>(path: string, { method = "GET", body }: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1/weather${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(null, null);
  }

  if (response.status === 401 && typeof window !== "undefined") {
    rememberReturnPath();
    window.location.assign("/login");
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(response.status, payload.error ?? null);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
