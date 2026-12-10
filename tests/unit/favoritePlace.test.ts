import { beforeEach, describe, expect, it } from "vitest";
import { placeIdOf, toFavoriteBody, samePlace } from "@/lib/favoritePlace";
import { GUEST_LIMIT, useFavoritesStore } from "@/lib/stores/favoritesStore";
import type { PlaceResult } from "@/lib/types/place";

const osm: PlaceResult = {
    osmType: "relation",
    osmId: "3349525",
    name: "Taipei",
    class: "boundary",
    type: "administrative",
    lat: 25.0478,
    lon: 121.5319,
    source: "Nominatim",
};

const coordinate: PlaceResult = {
    osmType: "coord",
    osmId: "25.05_121.53",
    name: "Somewhere",
    class: "place",
    type: "location",
    lat: 25.05,
    lon: 121.53,
    source: "Dashboard",
};

describe("favoritePlace", () => {
    it("OSM 地點的 id 是 OSM 類型:OSM id", () => {
        expect(placeIdOf(osm)).toBe("relation:3349525");
    });

    it("座標地點的 id 用 4 位小數", () => {
        expect(placeIdOf(coordinate)).toBe("coord:25.0500,121.5300");
    });

    it("座標地點的請求不帶 OSM 欄位", () => {
        expect(toFavoriteBody(coordinate)).toEqual({ name: "Somewhere", lat: 25.05, lon: 121.53 });
    });

    it("OSM 地點的請求帶 OSM 欄位", () => {
        expect(toFavoriteBody(osm)).toMatchObject({ osmType: "relation", osmId: "3349525" });
    });

    it("同一個地點視為相同", () => {
        expect(samePlace({ ...coordinate, id: "coord:25.0500,121.5300" }, coordinate)).toBe(true);
    });
});

describe("guest 收藏上限", () => {
    beforeEach(() => {
        window.localStorage.clear();
        useFavoritesStore.getState().clear();
    });

    it(`超過 ${GUEST_LIMIT} 個不再新增`, () => {
        for (let i = 0; i < GUEST_LIMIT + 2; i++) {
            useFavoritesStore.getState().addFavorite({ ...coordinate, osmId: `id-${i}` });
        }
        expect(useFavoritesStore.getState().favorites).toHaveLength(GUEST_LIMIT);
    });
});
