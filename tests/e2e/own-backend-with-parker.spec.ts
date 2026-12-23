import { test, expect } from "@playwright/test";
import { assertLocalWeatherDatabase } from "../../server/shared/local-database-guard";
import { loginAsTestAccount } from "./support/api";
import { DATABASE_URL, WEB_URL } from "./support/local-api";

const PREFIX = "e2e-qa-own-place";

test.describe("登入後的收藏與摘要都走自己的後端", () => {
    test.afterAll(async () => {
        assertLocalWeatherDatabase(DATABASE_URL);
        process.env.DATABASE_URL = DATABASE_URL;
        const { deletePlacesNamedLike } = await import("../../server/modules/weather/testing");
        await deletePlacesNamedLike(`${PREFIX}-%`);
    });

    test("Player 收藏搜到的地點,摘要打自己的後端,AI 沒設定時顯示暫時無法使用", async ({ page, request }) => {
        for (let index = 0; index < 5; index += 1) {
            const saved = await request.post("/api/v1/weather/places", {
                data: { name: `${PREFIX}-${index}`, lat: 51 + index * 0.01, lon: 61 + index * 0.01 },
            });
            expect(saved.status()).toBe(200);
        }
        await loginAsTestAccount(page);
        const sent: { method: string; url: URL; status?: number }[] = [];
        page.on("response", (response) =>
            sent.push({ method: response.request().method(), url: new URL(response.url()), status: response.status() }),
        );
        const callsTo = (path: string, method: string) =>
            sent.filter((call) => call.url.pathname === path && call.method === method);
        const own = new URL(WEB_URL).origin;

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
        expect(added.map((call) => [call.url.origin, call.status])).toEqual([[own, 201]]);

        await favorite.click();
        const summary = page.getByTestId("weather-summary");
        await expect(summary).toContainText("暫時無法使用");
        const summaries = callsTo("/api/v1/weather/summary", "GET");
        expect(summaries.map((call) => [call.url.origin, call.status])).toContainEqual([own, 503]);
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
