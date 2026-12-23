"use client";

import { useContext, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPlayer, type Player } from "@/lib/auth/authApi";
import { SessionCookieContext } from "@/lib/auth/sessionCookieContext";

export const sessionKey = ["session"] as const;

const subscribeNothing = () => () => {};

function useHydrated(): boolean {
  return useSyncExternalStore(subscribeNothing, () => true, () => false);
}

export function useSession(): { player: Player | null; isLoading: boolean; isAwaitingPlayer: boolean } {
  const hasSessionCookie = useContext(SessionCookieContext);
  const hydrated = useHydrated();
  const query = useQuery({
    queryKey: sessionKey,
    queryFn: fetchPlayer,
    retry: false,
    staleTime: 60 * 1000,
  });
  const isLoading = !hydrated || query.isPending;
  const player = hydrated ? query.data ?? null : null;
  return { player, isLoading, isAwaitingPlayer: isLoading && hasSessionCookie };
}
