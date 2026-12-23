import { test, expect, type Page } from "@playwright/test";
import { assertLocalWeatherDatabase } from "../../server/shared/local-database-guard";
import { deleteTestAccounts, loginAsTestAccount } from "./support/api";
import { mockForecast, mockPlaceSearch } from "./support/forecast";
import { DATABASE_URL } from "./support/local-api";

const DASHBOARD = "/weather-dashboard?lat=25.04&lon=121.53&city=Taipei";
const guestPlace = {
    osmType: "coord",
    osmId: "qa-guest-1",
    name: "e2e-acceptance-guest",
    class: "place",
    type: "city",
    lat: 16.01,
    lon: 26.01,
    source: "Mock",
};

async function expireSession(playerId: string) {
    assertLocalWeatherDatabase(DATABASE_URL);
    process.env.DATABASE_URL = DATABASE_URL;
    const { setSessionExpiry } = await import("../../server/modules/auth/testing");
    await setSessionExpiry(playerId, new Date(Date.now() - 1000));
}

async function expiredSessionOnDashboard(page: Page) {
    await mockForecast(page);
    await page.route("**/api/v1/weather/summary?**", (route) => route.fulfill({ json: { summary: "晴天" } }));
    const playerId = await loginAsTestAccount(page);
    const favoritesLoaded = page.waitForResponse("**/api/v1/weather/favorites");
    await page.goto(DASHBOARD, { waitUntil: "networkidle" });
    await favoritesLoaded;
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    await expireSession(playerId);
    await page.getByLabel("Save location").click();
    await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
}

test.describe("登入驗收補充", () => {
    test.afterAll(() => deleteTestAccounts("e2e-acceptance-%"));

    test("guest 按收藏只存瀏覽器,重新整理後還在,不打收藏 API", async ({ page }) => {
        const favoriteCalls: string[] = [];
        page.on("request", (sent) => {
            if (new URL(sent.url()).pathname.startsWith("/api/v1/weather/favorites")) favoriteCalls.push(sent.method());
        });
        await mockPlaceSearch(page, [guestPlace]);
        await page.goto("/", { waitUntil: "networkidle" });
        await page.getByRole("button", { name: /^Search$/i }).click();
        await page.getByPlaceholder(/Search a place/i).fill("mock");
        await page.getByLabel("Add to favorites").first().click();
        await expect(page.getByLabel("Remove from favorites").first()).toBeVisible();

        await page.reload();

        await expect(page.getByRole("link", { name: guestPlace.name })).toBeVisible();
        expect(await page.evaluate(() => localStorage.getItem("weather-guest-favorites"))).toContain(guestPlace.name);
        expect(favoriteCalls).toEqual([]);
    });

    test("登入後 localStorage 與 document.cookie 裡沒有任何登入資料", async ({ page }) => {
        const playerId = await loginAsTestAccount(page);
        await page.goto("/", { waitUntil: "networkidle" });
        await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();

        const session = (await page.context().cookies()).find((cookie) => cookie.name.includes("session_token"));
        const token = decodeURIComponent(session!.value).split(".")[0]!;
        const readable = await page.evaluate(() =>
            JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.cookie]),
        );
        expect(token.length).toBeGreaterThan(10);
        for (const secret of [playerId, token, `test-${playerId}@example.test`]) {
            expect(readable).not.toContain(secret);
        }
    });

    test("session 過期後按收藏,回到登入頁", async ({ page }) => {
        await expiredSessionOnDashboard(page);
        await expect(page.getByRole("button", { name: /Continue with Google/i })).toBeVisible();
    });

    test("session 過期回登入頁,重新登入後回到原本那一頁", async ({ page }) => {
        await expiredSessionOnDashboard(page);
        await page.route("**/api/v1/weather/auth/sign-in/social", async (route) => {
            const { callbackURL } = route.request().postDataJSON() as { callbackURL: string };
            await loginAsTestAccount(page);
            await route.fulfill({ json: { url: callbackURL } });
        });

        await page.waitForLoadState("networkidle");
        const signIn = page.waitForResponse("**/api/v1/weather/auth/sign-in/social");
        await page.getByRole("button", { name: /Continue with Google/i }).click();
        await signIn;

        await expect(page).toHaveURL(/\/weather-dashboard\?lat=25\.04&lon=121\.53/, { timeout: 15_000 });
    });
});
