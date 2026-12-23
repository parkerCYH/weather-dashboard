import { test, expect } from "@playwright/test";
import { assertLocalWeatherDatabase } from "../../server/shared/local-database-guard";
import { createHousePlayer, deleteHousePlayers } from "./support/api";
import { API_URL, DATABASE_URL, WEB_URL } from "./support/local-api";

const SESSION_KEY = "weather-session";
const PREFIX = "e2e-qa-own-place";

test.describe("自己後端的地點接上 parker-api 的登入功能", () => {
    const created: string[] = [];

    test.afterAll(async () => {
        await deleteHousePlayers(created);
        assertLocalWeatherDatabase(DATABASE_URL);
        process.env.DATABASE_URL = DATABASE_URL;
        const { deletePlacesNamedLike } = await import("../../server/modules/weather/testing");
        await deletePlacesNamedLike(`${PREFIX}-%`);
    });

    test("Player 把自己後端搜到的地點收藏到 parker-api,天氣摘要照舊打 parker-api", async ({ page, request }) => {
        const player = await createHousePlayer();
        created.push(player.playerId);
        for (let index = 0; index < 5; index += 1) {
            const saved = await request.post("/api/v1/weather/places", {
                data: { name: `${PREFIX}-${index}`, lat: 51 + index * 0.01, lon: 61 + index * 0.01 },
            });
            expect(saved.status()).toBe(200);
        }
        await page.goto("/login");
        await page.evaluate(
            ([key, value]) => localStorage.setItem(key, value),
            [SESSION_KEY, JSON.stringify({ playerId: player.playerId, sessionToken: player.sessionToken })],
        );
        const sent: { method: string; url: URL; status?: number }[] = [];
        page.on("response", (response) =>
            sent.push({ method: response.request().method(), url: new URL(response.url()), status: response.status() }),
        );
        const callsTo = (path: string, method: string) =>
            sent.filter((call) => call.url.pathname === path && call.method === method);
        const parker = new URL(API_URL).origin;

        const openSearch = async () => {
            await page.getByRole("button", { name: /^Search$/i }).click();
            await page.getByPlaceholder(/Search a place/i).fill(PREFIX);
            await expect(page.getByText(`${PREFIX}-0`).first()).toBeVisible();
        };

        await page.goto("/");
        await openSearch();
        await page.getByLabel("Add to favorites").first().click();
        await expect(page.getByLabel("Remove from favorites").first()).toBeVisible();
        await page.reload();
        const favorite = page.getByRole("link", { name: new RegExp(`${PREFIX}-\\d`) });
        await expect(favorite).toBeVisible();

        expect(callsTo("/api/v1/weather/places/search", "GET").map((call) => call.url.origin)).toContain(
            new URL(WEB_URL).origin,
        );
        const added = callsTo("/api/v1/weather/favorites", "POST");
        expect(added.map((call) => [call.url.origin, call.status])).toEqual([[parker, 201]]);

        await favorite.click();
        const summary = page.getByTestId("weather-summary");
        await expect(summary.locator("p")).toHaveText(/\S{10,}/);
        await expect(summary).not.toContainText("暫時無法使用");
        await expect(summary).not.toContainText("Generating weather summary", { timeout: 30_000 });
        const summaries = callsTo("/api/v1/weather/summary", "GET");
        expect(summaries.map((call) => [call.url.origin, call.status])).toContainEqual([parker, 200]);
        expect(callsTo("/api/v1/weather/forecast", "GET").map((call) => call.url.origin)).toContain(
            new URL(WEB_URL).origin,
        );

        await page.goto("/");
        await openSearch();
        await page.getByLabel("Remove from favorites").first().click();
        await expect(page.getByLabel("Add to favorites").first()).toBeVisible();
        await page.reload();
        await expect(page.getByText(/你還沒有收藏的地點/)).toBeVisible();
    });
});
