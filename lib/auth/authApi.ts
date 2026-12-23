import { ApiError } from "@/lib/apiError";
import { weatherFetch } from "@/lib/weatherApi";

export interface Player {
  id: string;
  email: string;
  name: string;
  image?: string | null;
}

export const LOGIN_CALLBACK_PATH = "/login/callback";

export async function fetchPlayer(): Promise<Player | null> {
  const session = await weatherFetch<{ user: Player } | null>("/auth/get-session");
  return session?.user ?? null;
}

export async function requestLoginUrl(): Promise<string> {
  const { reachable } = await weatherFetch<{ reachable: boolean }>("/auth/service");
  if (!reachable) throw new ApiError(null, null);
  const { url } = await weatherFetch<{ url: string }>("/auth/sign-in/social", {
    method: "POST",
    body: {
      provider: "parker",
      callbackURL: LOGIN_CALLBACK_PATH,
      errorCallbackURL: LOGIN_CALLBACK_PATH,
    },
  });
  return url;
}

export async function logout(): Promise<void> {
  await weatherFetch("/auth/sign-out", { method: "POST", body: {} });
}
