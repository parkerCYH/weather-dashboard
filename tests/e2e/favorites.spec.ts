import { test, expect, type Page } from "@playwright/test";
import {
    addFavorite,
    createHousePlayer,
    deleteHousePlayers,
    uniqueName,
    type HousePlayer,
} from "./support/api";

const GUEST_STORAGE_KEY = "weather-guest-favorites";
const SESSION_KEY = "weather-session";

const coordinateOffset = Math.floor(Math.random() * 6000) / 100;

function mockPlace(name: string, index: number) {
    return {
        osmType: "coord",
        osmId: `mock-${index}`,
        name,
        class: "place",
        type: "city",
        lat: 10 + coordinateOffset + index * 0.01,
        lon: 20 + coordinateOffset + index * 0.01,
        source: "Mock",
    };
}

async function mockSearch(page: Page, places: ReturnType<typeof mockPlace>[]) {
    await page.route("**/api/places/search**", (route) =>
        route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ source: "database", results: [] }),
        }),
    );
    await page.route("**/api/places/nominatim**", (route) =>
        route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ source: "nominatim", results: places }),
        }),
    );
}

async function search(page: Page) {
    await page.goto("/");
    await page.getByRole("button", { name: /^Search$/i }).click();
    await page.getByPlaceholder(/Search a place/i).fill("mock");
    await page.getByRole("button", { name: /Load more results/i }).click();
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
        const name = uniqueName("place");
        await mockSearch(page, [mockPlace(name, 1)]);
        await setSession(page, player);
        await search(page);

        await page.getByLabel("Add to favorites").first().click();
        await expect(page.getByLabel("Remove from favorites").first()).toBeVisible();

        await page.reload();
        await expect(page.getByRole("link", { name })).toBeVisible();

        await page.getByRole("button", { name: /^Search$/i }).click();
        await page.getByPlaceholder(/Search a place/i).fill("mock");
        await page.getByRole("button", { name: /Load more results/i }).click();
        await page.getByLabel("Remove from favorites").first().click();
        await expect(page.getByLabel("Add to favorites").first()).toBeVisible();

        await page.reload();
        await expect(page.getByText(/你還沒有收藏的地點/)).toBeVisible();
    });

    test("第 11 個 Favorite 顯示上限訊息", async ({ page }) => {
        const player = await newPlayer();
        for (let i = 0; i < 10; i++) {
            expect((await addFavorite(player, uniqueName("full"), i)).status).toBe(201);
        }
        await mockSearch(page, [mockPlace(uniqueName("eleventh"), 99)]);
        await setSession(page, player);
        await search(page);

        await page.getByLabel("Add to favorites").first().click();

        await expect(page.locator("p[role=alert]")).toHaveText("收藏已達上限(10 個)");
    });

    test("guest 收藏 3 個後不能再加,登入後 guest 的收藏清空", async ({ page }) => {
        const places = [1, 2, 3].map((i) => mockPlace(uniqueName("guest"), i));
        await page.goto("/");
        await page.evaluate(
            ([key, value]) => localStorage.setItem(key, value),
            [GUEST_STORAGE_KEY, JSON.stringify({ state: { favorites: places }, version: 0 })],
        );
        await mockSearch(page, [mockPlace(uniqueName("extra"), 4)]);
        await search(page);
        await expect(page.getByLabel("Add to favorites").first()).toBeDisabled();

        const player = await newPlayer();
        await page.evaluate(
            ([key, value]) => localStorage.setItem(key, value),
            [SESSION_KEY, JSON.stringify({ playerId: player.playerId, sessionToken: player.sessionToken })],
        );
        await page.goto("/");

        await expect(page.getByText(/你還沒有收藏的地點/)).toBeVisible();
        await expect
            .poll(async () =>
                JSON.parse((await page.evaluate((key) => localStorage.getItem(key), GUEST_STORAGE_KEY)) ?? "{}")
                    .state?.favorites?.length,
            )
            .toBe(0);
    });
});
