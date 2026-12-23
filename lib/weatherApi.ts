import { ApiError } from "@/lib/auth/parkerApi";

export async function weatherFetch<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1/weather${path}`);
  } catch {
    throw new ApiError(null, null);
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(response.status, payload.error ?? null);
  }
  return (await response.json()) as T;
}
