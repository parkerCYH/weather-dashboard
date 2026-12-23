"use client";

import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPlayer, type Player } from "@/lib/auth/authApi";

export const sessionKey = ["session"] as const;

const subscribeNothing = () => () => {};

function useHydrated(): boolean {
  return useSyncExternalStore(subscribeNothing, () => true, () => false);
}

export function useSession(): { player: Player | null; isLoading: boolean } {
  const hydrated = useHydrated();
  const query = useQuery({
    queryKey: sessionKey,
    queryFn: fetchPlayer,
    retry: false,
    staleTime: 60 * 1000,
  });
  if (!hydrated) return { player: null, isLoading: true };
  return { player: query.data ?? null, isLoading: query.isPending };
}
