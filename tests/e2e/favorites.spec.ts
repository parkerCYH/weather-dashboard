import { test, expect, type Page } from "@playwright/test";
import { mockPlaceSearch } from "./support/forecast";
import { addFavorite, deleteTestAccounts, loginAsTestAccount, type FixedPlace } from "./support/api";

const GUEST_STORAGE_KEY = "weather-guest-favorites";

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
    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Search$/i }).click();
    await page.getByPlaceholder(/Search a place/i).fill("mock");
    await expect(page.getByText(/Mock/).first()).toBeVisible();
}

test.describe("Favorite", () => {
    test.afterAll(() => deleteTestAccounts("e2e-favorite-%"));

    test("Player 新增、刪除 Favorite,重新整理後還在", async ({ page }) => {
        const { name } = searchPlace;
        await mockSearch(page, [mockPlace(searchPlace, 1)]);
        await loginAsTestAccount(page);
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
        await loginAsTestAccount(page);
        for (const place of fullPlaces) {
            expect((await addFavorite(page, place)).status()).toBe(201);
        }
        await mockSearch(page, [mockPlace(eleventhPlace, 99)]);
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
