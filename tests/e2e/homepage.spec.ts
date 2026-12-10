import { test, expect } from "@playwright/test";

test.describe("首頁 Smoke Test", () => {
    test("登入頁顯示標題與 Google 登入按鈕", async ({ page }) => {
        await page.goto("/login");
        await expect(page.getByRole("heading", { name: /Log in to Dashboard/i })).toBeVisible();
        await expect(page.getByRole("button", { name: /Continue with Google/i })).toBeVisible();
    });
});
