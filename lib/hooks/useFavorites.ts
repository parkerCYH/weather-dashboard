"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/apiError";
import { weatherFetch } from "@/lib/weatherApi";
import { useSession } from "@/lib/auth/useAuth";
import {
    fromServerPlace,
    placeIdOf,
    samePlace,
    toFavoriteBody,
    type ServerPlace,
} from "@/lib/favoritePlace";
import { PlaceResult } from "@/lib/types/place";
import { useFavoritesStore, GUEST_LIMIT } from "@/lib/stores/favoritesStore";

export const SERVER_FAVORITE_LIMIT = 10;

export const favoriteKeys = {
    all: ["favorites"] as const,
};

function useServerFavorites(enabled: boolean) {
    return useQuery({
        queryKey: favoriteKeys.all,
        enabled,
        queryFn: async () => {
            const data = await weatherFetch<{ favorites: ServerPlace[] }>("/favorites");
            return data.favorites.map(fromServerPlace);
        },
        staleTime: 5 * 60 * 1000,
    });
}

export function useFavorites(): { favorites: PlaceResult[]; isLoading: boolean } {
    const { player, isAwaitingPlayer } = useSession();
    const storeList = useFavoritesStore((s) => s.favorites);
    const serverQuery = useServerFavorites(!!player);

    if (player) {
        return {
            favorites: serverQuery.data ?? [],
            isLoading: serverQuery.isLoading,
        };
    }
    if (isAwaitingPlayer) return { favorites: [], isLoading: true };
    return { favorites: storeList, isLoading: false };
}

export function useIsFavorite(place: PlaceResult): boolean {
    const { favorites } = useFavorites();
    return favorites.some((f) => samePlace(f, place));
}

export function useIsAtFavoritesLimit(): boolean {
    const { player } = useSession();
    const storeCount = useFavoritesStore((s) => s.favorites.length);
    if (player) return false;
    return storeCount >= GUEST_LIMIT;
}

export function favoriteErrorMessage(error: unknown): string | null {
    if (!(error instanceof ApiError)) return null;
    if (error.code === "favorite_limit_reached") {
        return `收藏已達上限(${SERVER_FAVORITE_LIMIT} 個)`;
    }
    return "收藏失敗,請稍後再試";
}

export function useAddFavorite() {
    const { player, isLoading } = useSession();
    const queryClient = useQueryClient();
    const storeAdd = useFavoritesStore((s) => s.addFavorite);

    const serverMutation = useMutation({
        mutationFn: (place: PlaceResult) =>
            weatherFetch<ServerPlace>("/favorites", {
                method: "POST",
                body: toFavoriteBody(place),
            }),
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: favoriteKeys.all });
        },
    });

    return {
        addFavorite: (place: PlaceResult) => {
            if (isLoading) return;
            if (player) {
                serverMutation.mutate(place);
            } else {
                storeAdd(place);
            }
        },
        isPending: serverMutation.isPending,
        errorMessage: favoriteErrorMessage(serverMutation.error),
    };
}

export function useRemoveFavorite() {
    const { player, isLoading } = useSession();
    const queryClient = useQueryClient();
    const storeRemove = useFavoritesStore((s) => s.removeFavorite);

    const serverMutation = useMutation({
        mutationFn: (place: PlaceResult) =>
            weatherFetch<void>(
                `/favorites/${encodeURIComponent(placeIdOf(place))}`,
                { method: "DELETE" },
            ),
        onMutate: async (place) => {
            await queryClient.cancelQueries({ queryKey: favoriteKeys.all });
            const prev = queryClient.getQueryData<PlaceResult[]>(favoriteKeys.all);
            queryClient.setQueryData<PlaceResult[]>(favoriteKeys.all, (old) =>
                (old ?? []).filter((f) => !samePlace(f, place)),
            );
            return { prev };
        },
        onError: (_err, _place, ctx) => {
            if (ctx?.prev) queryClient.setQueryData(favoriteKeys.all, ctx.prev);
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: favoriteKeys.all });
        },
    });

    return {
        removeFavorite: (place: PlaceResult) => {
            if (isLoading) return;
            if (player) {
                serverMutation.mutate(place);
            } else {
                storeRemove(place.osmType, String(place.osmId));
            }
        },
        isPending: serverMutation.isPending,
    };
}
