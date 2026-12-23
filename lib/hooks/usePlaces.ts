"use client";

import { useQuery } from "@tanstack/react-query";
import { fromServerPlace, type ServerPlace } from "@/lib/favoritePlace";
import { weatherFetch } from "@/lib/weatherApi";

export const placeKeys = {
    all: ["places"] as const,
    search: (query: string) => [...placeKeys.all, "search", query] as const,
};

const MIN_QUERY_LENGTH = 2;

export function usePlaceSearch(query: string) {
    const trimmed = query.trim();
    return useQuery({
        queryKey: placeKeys.search(trimmed),
        queryFn: async () => {
            const data = await weatherFetch<{ results: ServerPlace[] }>(
                `/places/search?q=${encodeURIComponent(trimmed)}`,
            );
            return data.results.map(fromServerPlace);
        },
        enabled: trimmed.length >= MIN_QUERY_LENGTH,
        staleTime: 5 * 60 * 1000,
        retry: false,
    });
}
