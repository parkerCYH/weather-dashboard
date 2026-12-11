import { test, expect, type Page } from "@playwright/test";
import {
    addFavorite,
    apiStatus,
    createHousePlayer,
    createLoginCode,
    deleteHousePlayers,
    type HousePlayer,
} from "./support/api";

const SESSION_KEY = "weather-session";

async function loginWithSession(page: Page, player: HousePlayer) {
    await page.goto("/login");
    await page.evaluate(
        ([key, value]) => localStorage.setItem(key, value),
        [SESSION_KEY, JSON.stringify({ playerId: player.playerId, sessionToken: player.sessionToken })],
    );
    await page.goto("/");
}

const ERROR_CASES = [
    ["access_denied", "你取消了 Google 登入"],
    ["google_auth_failed", "Google 登入失敗,請再試一次"],
    ["forbidden_app", "這個帳號沒有 weather 的使用權限"],
] as const;

test.describe("weather 登入", () => {
    const created: string[] = [];

    test.afterAll(async () => {
        await deleteHousePlayers(created);
    });

    async function newPlayer() {
        const player = await createHousePlayer();
        created.push(player.playerId);
        return player;
    }

    test("開發模式的登入頁只有 Google 登入與 guest 入口", async ({ page }) => {
        await page.goto("/login");

        await expect(page.getByRole("link", { name: "Continue as Guest →" })).toBeVisible();
        await expect(page.getByRole("button", { name: /Google/i })).toBeVisible();
        await expect(page.getByLabel(/email/i)).toHaveCount(0);
        await expect(page.getByLabel(/password/i)).toHaveCount(0);
        await expect(page.locator("input")).toHaveCount(0);
    });

    test("帶入登入狀態後看得到自己的 Favorite 與 Sign out", async ({ page }) => {
        const player = await newPlayer();
        const name = "e2e-login-favorite";
        expect((await addFavorite(player, { name, lat: 15.01, lon: 25.01 })).status).toBe(201);

        await loginWithSession(page, player);

        await expect(page.getByRole("link", { name })).toBeVisible();
        await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    });

    test("有效的一次性 code 登入成功,網址不留 code 與 token", async ({ page }) => {
        const { code, cleanup } = await createLoginCode();
        try {
            await page.goto(`/login/callback?code=${code}`);

            await expect(page).not.toHaveURL(/\/login\/callback/);
            await expect(page).not.toHaveURL(/code=|token=/);
            await expect
                .poll(() => page.evaluate((key) => localStorage.getItem(key), SESSION_KEY))
                .toContain("sessionToken");
        } finally {
            await cleanup();
        }
    });

    test("同一個 code 第二次使用與亂寫的 code 顯示失效訊息", async ({ page, browser }) => {
        const { code, cleanup } = await createLoginCode();
        try {
            await page.goto(`/login/callback?code=${code}`);
            await expect(page).not.toHaveURL(/\/login\/callback/);

            const second = await browser.newPage();
            await second.goto(`${new URL(page.url()).origin}/login/callback?code=${code}`);
            await expect(second.locator("p[role=alert]")).toHaveText("登入連結已失效或已使用過,請重新登入");
            await second.close();
        } finally {
            await cleanup();
        }

        const third = await browser.newPage();
        await third.goto(`${new URL(page.url()).origin}/login/callback?code=not-a-real-code`);
        await expect(third.locator("p[role=alert]")).toHaveText("登入連結已失效或已使用過,請重新登入");
        await expect(third).not.toHaveURL(/code=/);
        await third.close();
    });

    for (const [error, message] of ERROR_CASES) {
        test(`?error=${error} 顯示對應訊息與重新登入入口`, async ({ page }) => {
            await page.goto(`/login/callback?error=${error}`);

            await expect(page.locator("p[role=alert]")).toHaveText(message);
            await expect(page.getByRole("link", { name: "重新登入" })).toHaveAttribute("href", "/login");
        });
    }

    test("登出後舊 token 失效,再進要登入的功能回到登入頁", async ({ page }) => {
        const player = await newPlayer();
        await loginWithSession(page, player);
        const stored = await page.evaluate((key) => localStorage.getItem(key), SESSION_KEY);
        expect(stored).not.toBeNull();
        const { sessionToken } = JSON.parse(stored!) as { sessionToken: string };
        expect(await apiStatus("/auth/me", sessionToken)).toBe(200);

        await page.getByRole("button", { name: "Sign out" }).click();

        await expect(page.locator("header").getByText("Guest", { exact: true })).toBeVisible();
        expect(await page.evaluate((key) => localStorage.getItem(key), SESSION_KEY)).toBeNull();
        await expect.poll(() => apiStatus("/auth/me", sessionToken)).toBe(401);

        await page.evaluate(
            ([key, value]) => localStorage.setItem(key, value),
            [SESSION_KEY, stored!],
        );
        await page.goto("/");
        await expect(page).toHaveURL(/\/login$/);
        expect(await page.evaluate((key) => localStorage.getItem(key), SESSION_KEY)).toBeNull();
    });
});
