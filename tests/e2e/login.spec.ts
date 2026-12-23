import { test, expect } from "@playwright/test";
import { addFavorite, deleteTestAccounts, loginAsTestAccount } from "./support/api";

const ERROR_CASES = [
    ["access_denied", "你取消了 Google 登入"],
    ["google_auth_failed", "Google 登入失敗,請再試一次"],
    ["forbidden_app", "這個帳號沒有 weather 的使用權限"],
    ["something_else", "登入失敗,請重新登入"],
] as const;

test.describe("weather 登入", () => {
    test.afterAll(() => deleteTestAccounts("e2e-login-%"));

    test("登入頁只有 Google 登入與 guest 入口", async ({ page }) => {
        await page.goto("/login");

        await expect(page.getByRole("link", { name: "Continue as Guest →" })).toBeVisible();
        await expect(page.getByRole("button", { name: /Google/i })).toBeVisible();
        await expect(page.locator("input")).toHaveCount(0);
    });

    test("按 Google 登入會帶著自己的導回網址到登入服務", async ({ page }) => {
        await page.goto("/login");
        const authorize = page.waitForRequest((request) => request.url().includes("/oauth2/authorize"));
        await page.getByRole("button", { name: /Google/i }).click();

        const url = new URL((await authorize).url());
        expect(url.searchParams.get("redirect_uri")).toContain("/api/v1/weather/auth/");
    });

    test("登入服務連不上時顯示訊息,留在登入頁", async ({ page }) => {
        await page.route("**/api/v1/weather/auth/service", (route) => route.fulfill({ json: { reachable: false } }));
        await page.goto("/login");
        await page.getByRole("button", { name: /Google/i }).click();

        await expect(page.locator("p[role=alert]")).toHaveText("連不上登入服務,請稍後再試");
        await expect(page).toHaveURL(/\/login$/);
    });

    for (const [error, message] of ERROR_CASES) {
        test(`?error=${error} 顯示對應訊息與重新登入入口`, async ({ page }) => {
            await page.goto(`/login/callback?error=${error}`);

            await expect(page.locator("p[role=alert]")).toHaveText(message);
            await expect(page.getByRole("link", { name: "重新登入" })).toHaveAttribute("href", "/login");
        });
    }

    test("登入後看得到收藏與 Sign out,cookie 讀不到,localStorage 沒有登入資料", async ({ page }) => {
        const name = "e2e-login-favorite";
        await loginAsTestAccount(page);
        expect((await addFavorite(page, { name, lat: 15.01, lon: 25.01 })).status()).toBe(201);

        await page.goto("/");

        await expect(page.getByRole("link", { name })).toBeVisible();
        await expect(page.getByTestId("player-name")).toHaveText("測試帳號");
        await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
        expect(await page.evaluate(() => document.cookie)).not.toContain("session_token");
        const session = (await page.context().cookies()).find((cookie) => cookie.name.includes("session_token"));
        expect(session?.httpOnly).toBe(true);
        expect(await page.evaluate(() => Object.keys(localStorage))).not.toContain("weather-session");
    });

    test("從登入服務回來後清掉訪客收藏並回首頁", async ({ page }) => {
        await loginAsTestAccount(page);
        await page.goto("/login");
        await page.evaluate(() => {
            const favorite = { name: "guest", lat: 1, lon: 2, osmType: "coord", osmId: "1" };
            localStorage.setItem("weather-guest-favorites", JSON.stringify({ state: { favorites: [favorite] }, version: 0 }));
        });
        await page.goto("/login/callback");

        await expect(page).not.toHaveURL(/\/login\/callback/);
        await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
        const stored = await page.evaluate(() => localStorage.getItem("weather-guest-favorites"));
        expect(JSON.parse(stored!).state.favorites).toEqual([]);
    });

    test("登出後回到訪客,舊 cookie 打收藏回 401", async ({ page }) => {
        await loginAsTestAccount(page);
        await page.goto("/");
        const before = await page.context().cookies();

        await page.getByRole("button", { name: "Sign out" }).click();

        await expect(page.locator("header").getByText("Guest", { exact: true })).toBeVisible();
        await page.context().addCookies(before);
        expect((await page.request.get("/api/v1/weather/favorites")).status()).toBe(401);
    });
});
