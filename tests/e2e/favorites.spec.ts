import { test, expect, type Page } from "@playwright/test";
import { mockPlaceSearch } from "./support/forecast";
import {
    addFavorite,
    createHousePlayer,
    deleteHousePlayers,
    type FixedPlace,
    type HousePlayer,
} from "./support/api";

const GUEST_STORAGE_KEY = "weather-guest-favorites";
const SESSION_KEY = "weather-session";

function mockPlace({ name, lat, lon }: FixedPlace, index: number) {
    return {
        osmType: "coord",
        osmId: `mock-${index}`,
        name,
        class: "place",
        type: "city",
        lat,
        lon,
        source: "Mock",
    };
}

const searchPlace: FixedPlace = { name: "e2e-favorite-search", lat: 11.01, lon: 21.01 };
const fullPlaces: FixedPlace[] = Array.from({ length: 10 }, (_, i) => ({
    name: `e2e-favorite-full-${i}`,
    lat: 12 + i * 0.01,
    lon: 22 + i * 0.01,
}));
const eleventhPlace: FixedPlace = { name: "e2e-favorite-eleventh", lat: 13.01, lon: 23.01 };
const guestPlaces: FixedPlace[] = [1, 2, 3, 4].map((i) => ({
    name: `e2e-favorite-guest-${i}`,
    lat: 14 + i * 0.01,
    lon: 24 + i * 0.01,
}));

async function mockSearch(page: Page, places: ReturnType<typeof mockPlace>[]) {
    await mockPlaceSearch(page, places);
}

async function search(page: Page) {
    await page.goto("/");
    await page.getByRole("button", { name: /^Search$/i }).click();
    await page.getByPlaceholder(/Search a place/i).fill("mock");
    await expect(page.getByText(/Mock/).first()).toBeVisible();
}

async function setSession(page: Page, player: HousePlayer) {
    await page.goto("/login");
    await page.evaluate(
        ([key, value]) => localStorage.setItem(key, value),
        [SESSION_KEY, JSON.stringify({ playerId: player.playerId, sessionToken: player.sessionToken })],
    );
}

test.describe("Favorite", () => {
    const created: string[] = [];

    test.afterAll(async () => {
        await deleteHousePlayers(created);
    });

    async function newPlayer() {
        const player = await createHousePlayer();
        created.push(player.playerId);
        return player;
    }

    test("Player 新增、刪除 Favorite,重新整理後還在", async ({ page }) => {
        const player = await newPlayer();
        const { name } = searchPlace;
        await mockSearch(page, [mockPlace(searchPlace, 1)]);
        await setSession(page, player);
        await search(page);

        await page.getByLabel("Add to favorites").first().click();
        await expect(page.getByLabel("Remove from favorites").first()).toBeVisible();

        await page.reload();
        await expect(page.getByRole("link", { name })).toBeVisible();

        await page.getByRole("button", { name: /^Search$/i }).click();
        await page.getByPlaceholder(/Search a place/i).fill("mock");
        await page.getByLabel("Remove from favorites").first().click();
        await expect(page.getByLabel("Add to favorites").first()).toBeVisible();

        await page.reload();
        await expect(page.getByText(/你還沒有收藏的地點/)).toBeVisible();
    });

    test("第 11 個 Favorite 顯示上限訊息", async ({ page }) => {
        const player = await newPlayer();
        for (const place of fullPlaces) {
            expect((await addFavorite(player, place)).status).toBe(201);
        }
        await mockSearch(page, [mockPlace(eleventhPlace, 99)]);
        await setSession(page, player);
        await search(page);

        await page.getByLabel("Add to favorites").first().click();

        await expect(page.locator("p[role=alert]")).toHaveText("收藏已達上限(10 個)");
    });

    test("guest 收藏 3 個後不能再加", async ({ page }) => {
        const places = guestPlaces.slice(0, 3).map((place, i) => mockPlace(place, i + 1));
        await page.goto("/");
        await page.evaluate(
            ([key, value]) => localStorage.setItem(key, value),
            [GUEST_STORAGE_KEY, JSON.stringify({ state: { favorites: places }, version: 0 })],
        );
        await mockSearch(page, [mockPlace(guestPlaces[3], 4)]);
        await search(page);
        await expect(page.getByLabel("Add to favorites").first()).toBeDisabled();
    });
});
