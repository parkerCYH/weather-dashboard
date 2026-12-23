"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchPlayer, type Player } from "@/lib/auth/authApi";

export const sessionKey = ["session"] as const;

export function useSession(): { player: Player | null; isLoading: boolean } {
  const query = useQuery({
    queryKey: sessionKey,
    queryFn: fetchPlayer,
    retry: false,
    staleTime: 60 * 1000,
  });
  return { player: query.data ?? null, isLoading: query.isPending };
}
