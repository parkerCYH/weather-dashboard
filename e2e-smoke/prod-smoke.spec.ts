import { test, expect } from "@playwright/test";

const API_URL = process.env.SMOKE_API_URL ?? "https://parker-api.vercel.app";
const WEATHER = `${API_URL}/api/v1/weather`;
const FORECAST = `${WEATHER}/forecast?latitude=25.04&longitude=121.53`;

test.describe("weather 正式站頁面", () => {
    test("首頁打得開,網頁標題是 weather", async ({ page }) => {
        const res = await page.goto("/");
        expect(res?.status()).toBe(200);
        await expect(page).toHaveTitle("weather");
    });

    test("guest 搜尋 Taipei 看得到天氣(搜尋結果顯示臺北市)", async ({ page }) => {
        await page.goto("/");
        await page.getByRole("button", { name: /^Search$/i }).click();
        await page.getByPlaceholder(/Search a place/i).fill("taipei");
        await page.getByText("臺北市, 臺灣").first().click();
        await expect(page).toHaveURL(/\/weather-dashboard\?lat=/);
        await expect(page.getByTestId("weather-summary")).toBeVisible({ timeout: 30_000 });
        await expect(page.locator("p[role=alert]")).toHaveCount(0);
    });

    test("guest 用國家與城市下拉選單看得到天氣", async ({ page }) => {
        await page.goto("/");
        await page.getByRole("combobox").nth(0).click();
        await page.getByRole("option", { name: "United States" }).click();
        await page.getByRole("combobox").nth(1).click();
        await page.getByRole("option").first().click();
        await page.getByRole("button", { name: "Go" }).click();
        await expect(page).toHaveURL(/\/weather-dashboard\?country=US/);
        await expect(page.getByTestId("weather-summary")).toBeVisible({ timeout: 30_000 });
        await expect(page.locator("p[role=alert]")).toHaveCount(0);
    });

    test("guest 看不到 Weather Summary,看到登入提示", async ({ page }) => {
        await page.goto("/weather-dashboard?lat=25.04&lon=121.53&city=Taipei");
        const summary = page.getByTestId("weather-summary");
        await expect(summary).toContainText("登入後才看得到 Weather Summary", { timeout: 30_000 });
        await expect(summary.getByRole("link", { name: "前往登入" })).toBeVisible();
    });

    test("登入頁沒有 House Player 表單", async ({ page }) => {
        const res = await page.goto("/login");
        expect(res?.status()).toBe(200);
        await expect(page.getByRole("button", { name: /Continue with Google/i })).toBeVisible();
        await expect(page.getByLabel("House Player email")).toHaveCount(0);
        await expect(page.getByLabel("House Player password")).toHaveCount(0);
        await expect(page.getByRole("button", { name: "House Player 登入" })).toHaveCount(0);
    });
});

test.describe("parker-api 正式站 weather", () => {
    test("查天氣不帶 token 回 200", async ({ request }) => {
        expect((await request.get(FORECAST)).status()).toBe(200);
    });

    test("搜尋 Place 不帶 token 回 200", async ({ request }) => {
        expect((await request.get(`${WEATHER}/places/search?q=Taipei`)).status()).toBe(200);
    });

    test("Favorite 不帶 token 回 401", async ({ request }) => {
        expect((await request.get(`${WEATHER}/favorites`)).status()).toBe(401);
    });

    test("Weather Summary 不帶 token 回 401", async ({ request }) => {
        expect((await request.get(`${WEATHER}/summary?latitude=25.04&longitude=121.53`)).status()).toBe(401);
    });
});
