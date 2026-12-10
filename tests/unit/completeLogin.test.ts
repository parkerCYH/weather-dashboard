import { beforeEach, describe, expect, it } from "vitest";
import { completeLogin } from "@/lib/auth/completeLogin";
import { useFavoritesStore } from "@/lib/stores/favoritesStore";

describe("completeLogin", () => {
    beforeEach(() => {
        localStorage.clear();
        useFavoritesStore.setState({ favorites: [] });
    });

    it("登入成功時清空 guest 收藏", () => {
        useFavoritesStore.setState({
            favorites: [{ name: "a", lat: 1, lon: 2, osmType: "coord", osmId: "1", class: "place", type: "city", source: "Mock" }],
        });
        completeLogin({ playerId: "p", sessionToken: "t" });
        expect(useFavoritesStore.getState().favorites).toEqual([]);
    });
});
