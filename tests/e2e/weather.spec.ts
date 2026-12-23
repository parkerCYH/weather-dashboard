import { test, expect, type Page } from "@playwright/test";
import { assertLocalWeatherDatabase } from "../../server/shared/local-database-guard";
import { createHousePlayer, deleteHousePlayers, type HousePlayer } from "./support/api";
import { mockForecast, mockPlaceSearch } from "./support/forecast";
import { API_URL, DATABASE_URL, OPEN_METEO_STUB_URL } from "./support/local-api";

const SESSION_KEY = "weather-session";

const taipei = {
    id: "relation:3349525",
    osmType: "relation",
    osmId: "3349525",
    name: "Taipei, Taiwan",
    class: "boundary",
    type: "administrative",
    lat: 25.0478,
    lon: 121.5319,
    source: "Nominatim",
};

async function searchTaipei(page: Page) {
    await page.goto("/");
    await page.getByRole("button", { name: /^Search$/i }).click();
    await page.getByPlaceholder(/Search a place/i).fill("taipei");
    await page.getByText("Taipei, Taiwan").first().click();
}

async function loginAs(page: Page, player: HousePlayer) {
    await page.goto("/login");
    await page.evaluate(
        ([key, value]) => localStorage.setItem(key, value),
        [SESSION_KEY, JSON.stringify({ playerId: player.playerId, sessionToken: player.sessionToken })],
    );
}

test.describe("訪客與天氣", () => {
    test("訪客可直接訪問首頁,看到 guest 提示與 Guest badge", async ({ page }) => {
        await page.goto("/");
        await expect(page).not.toHaveURL(/\/login/);
        await expect(page.getByText(/browsing as a guest/i).first()).toBeVisible();
        await expect(page.locator("header").getByText("Guest", { exact: true })).toBeVisible();
        await expect(page.locator("header").getByRole("link", { name: /Sign in/i })).toBeVisible();
    });

    test("Continue as Guest 按鈕跳轉至首頁", async ({ page }) => {
        await page.goto("/login");
        await page.getByText(/Continue as Guest/i).first().click();
        await expect(page).toHaveURL("/");
    });

    test("guest 搜尋 Place 後看得到天氣", async ({ page }) => {
        await mockPlaceSearch(page, [taipei]);
        await mockForecast(page);
        await searchTaipei(page);

        await expect(page).toHaveURL(/\/weather-dashboard\?lat=25\.0478/);
        await expect(page.getByText("Taipei, Taiwan").first()).toBeVisible();
        await expect(page.getByTestId("weather-summary")).toBeVisible();
    });

    test("guest 用國家與城市下拉選單看得到天氣,不打 parker-api 拿國家與城市", async ({ page }) => {
        const requested: string[] = [];
        page.on("request", (request) => requested.push(request.url()));
        await mockForecast(page);

        await page.goto("/");
        await page.getByRole("combobox").nth(0).click();
        await page.getByRole("option", { name: "United States" }).click();
        await page.getByRole("combobox").nth(1).click();
        await page.getByRole("option").first().click();
        await page.getByRole("button", { name: "Go" }).click();

        await expect(page).toHaveURL(/\/weather-dashboard\?country=US/);
        await expect(page.getByTestId("weather-summary")).toBeVisible();
        expect(requested.filter((url) => /\/(countries|cities)/.test(new URL(url).pathname))).toEqual([]);
        expect(requested.some((url) => url.includes("/weather/forecast"))).toBe(true);
    });

    test("天氣 API 回 429 時畫面顯示對應訊息", async ({ page }) => {
        await mockForecast(page, 429);
        await page.goto("/weather-dashboard?lat=25.04&lon=121.53&city=Taipei");
        await expect(page.locator("p[role=alert]")).toHaveText("請求太頻繁,請稍後再試");
    });
});

test.describe("訪客走自己的後端", () => {
    test.afterAll(async () => {
        assertLocalWeatherDatabase(DATABASE_URL);
        process.env.DATABASE_URL = DATABASE_URL;
        const { deletePlacesNamedLike } = await import("../../server/modules/weather/testing");
        await deletePlacesNamedLike("e2e-own-backend-%");
    });

    test("搜尋、看天氣、國家與城市選單都不打 parker-api", async ({ page, request }) => {
        for (let index = 0; index < 5; index += 1) {
            const saved = await request.post("/api/v1/weather/places", {
                data: { name: `e2e-own-backend-${index}`, lat: 31 + index * 0.01, lon: 41 + index * 0.01 },
            });
            expect(saved.status()).toBe(200);
        }
        const requested: string[] = [];
        page.on("request", (sent) => requested.push(sent.url()));

        await page.goto("/");
        await page.getByRole("button", { name: /^Search$/i }).click();
        await page.getByPlaceholder(/Search a place/i).fill("e2e-own-backend");
        await page.getByText("e2e-own-backend-0").first().click();
        await expect(page).toHaveURL(/\/weather-dashboard\?lat=31/);
        await expect(page.getByTestId("weather-summary")).toBeVisible();

        await page.goto("/");
        await page.getByRole("combobox").nth(0).click();
        await page.getByRole("option", { name: "United States" }).click();
        await page.getByRole("combobox").nth(1).click();
        await page.getByRole("option").first().click();
        await page.getByRole("button", { name: "Go" }).click();
        await expect(page).toHaveURL(/\/weather-dashboard\?country=US/);
        await expect(page.getByTestId("weather-summary")).toBeVisible();

        const paths = requested.map((url) => new URL(url).pathname);
        expect(paths).toContain("/api/v1/weather/places/search");
        expect(paths).toContain("/api/v1/weather/forecast");
        expect(requested.filter((url) => new URL(url).origin === new URL(API_URL).origin)).toEqual([]);
    });
});

test.describe("Weather Summary", () => {
    const created: string[] = [];

    test.afterAll(async () => {
        await deleteHousePlayers(created);
    });

    test("guest 看到登入提示", async ({ page }) => {
        await mockForecast(page);
        await page.goto("/weather-dashboard?lat=25.04&lon=121.53&city=Taipei");
        const summary = page.getByTestId("weather-summary");
        await expect(summary).toContainText("登入後才看得到 Weather Summary");
        await expect(summary.getByRole("link", { name: "前往登入" })).toBeVisible();
    });

    test("Player 看得到 Weather Summary", async ({ page }) => {
        const player = await createHousePlayer();
        created.push(player.playerId);
        await mockForecast(page);
        await page.route("**/weather/summary**", (route) => route.continue());
        await loginAs(page, player);
        await page.goto("/weather-dashboard?lat=25.04&lon=121.53&city=Taipei");

        const summary = page.getByTestId("weather-summary");
        await expect(summary).not.toContainText("登入後才看得到");
        await expect(summary).not.toContainText("Generating weather summary", { timeout: 30_000 });
        await expect(summary).not.toContainText("暫時無法使用");
        await expect(summary.locator("p")).toHaveText(/\S{10,}/);

        const stubbed = (await (await fetch(`${OPEN_METEO_STUB_URL}/__requests`)).json()) as string[];
        expect(stubbed.length).toBeGreaterThan(0);
        expect(stubbed.every((path) => path.startsWith("/v1/forecast?"))).toBe(true);
    });
});
