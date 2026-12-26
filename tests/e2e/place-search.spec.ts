import { expect, test, type Page } from "@playwright/test";
import { mockForecast, mockPlaceSearch } from "./support/forecast";

const GUEST_STORAGE_KEY = "weather-guest-favorites";

const place = (n: number) => ({
    id: `relation:${n}`,
    osmType: "relation",
    osmId: `${n}`,
    name: `Rowtown ${n}`,
    class: "boundary",
    type: "administrative",
    lat: 25 + n / 100,
    lon: 121 + n / 100,
    source: "Nominatim",
});

const destination = /\/weather-dashboard\?lat=25\.01&lon=121\.01&city=Rowtown(%20|\+| )1&mode=/;

async function search(page: Page) {
    await mockPlaceSearch(page, [place(1), place(2)]);
    await mockForecast(page);
    await page.goto("/");
    await page.getByRole("button", { name: /^Search$/i }).click();
    await page.getByPlaceholder(/Search a place/i).fill("rowtown");
    await expect(viewButton(page)).toBeVisible();
}

const viewButton = (page: Page) => page.getByRole("button", { name: /Rowtown 1/ });

test.describe("搜尋結果的一列", () => {
    test("console 沒有按鈕巢狀的錯誤", async ({ page }) => {
        const errors: string[] = [];
        page.on("console", (message) => {
            if (message.type() === "error") errors.push(message.text());
        });
        await search(page);
        await expect(page.getByLabel("Add to favorites").first()).toBeVisible();

        expect(errors.filter((text) => /cannot contain a nested|cannot be a descendant of/.test(text))).toEqual([]);
    });

    test("點地點名稱會到天氣頁", async ({ page }) => {
        await search(page);
        await page.getByText("Rowtown 1", { exact: true }).click();
        await expect(page).toHaveURL(destination);
    });

    for (const [where, position] of [
        ["左上留白", () => ({ x: 4, y: 4 })],
        ["右下留白(星號下方)", (width: number) => ({ x: width - 20, y: 60 })],
    ] as const) {
        test(`點列的${where}會到天氣頁`, async ({ page }) => {
            await search(page);
            const box = (await viewButton(page).boundingBox())!;
            await viewButton(page).click({ position: position(box.width) });
            await expect(page).toHaveURL(destination);
        });
    }

    test("點星號只切換收藏,網址不變", async ({ page }) => {
        await search(page);
        const url = page.url();
        await page.getByLabel("Add to favorites").first().click();
        await expect(page.getByLabel("Remove from favorites")).toBeVisible();
        expect(page.url()).toBe(url);
    });

    test("鍵盤先停在看天氣再停在星號,Enter 與空白鍵各自作用", async ({ page }) => {
        await search(page);
        const url = page.url();
        const star = page.getByRole("button", { name: /(Add to|Remove from) favorites/ }).first();

        await page.getByPlaceholder(/Search a place/i).focus();
        await page.keyboard.press("Tab");
        await expect(viewButton(page)).toBeFocused();
        await expect(viewButton(page)).not.toHaveAccessibleName(/favorites/i);
        await page.keyboard.press("Tab");
        await expect(star).toBeFocused();

        await page.keyboard.press("Enter");
        await expect(star).toHaveAccessibleName("Remove from favorites");
        await page.keyboard.press("Space");
        await expect(star).toHaveAccessibleName("Add to favorites");
        expect(page.url()).toBe(url);

        await page.keyboard.press("Shift+Tab");
        await expect(viewButton(page)).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(destination);
    });

    test("滑鼠移到地點名稱上顯示完整名稱提示", async ({ page }) => {
        await search(page);
        await page.getByText("Rowtown 1", { exact: true }).hover();
        await expect(page.getByRole("tooltip")).toHaveText("Rowtown 1");
    });

    test("收藏到上限時星號不能點,移上去顯示提示", async ({ page }) => {
        const favorites = [3, 4, 5].map(place);
        await page.goto("/");
        await page.evaluate(
            ([key, value]) => localStorage.setItem(key, value),
            [GUEST_STORAGE_KEY, JSON.stringify({ state: { favorites }, version: 0 })],
        );
        await search(page);
        const star = page.getByLabel("Add to favorites").first();
        await expect(star).toBeDisabled();
        await star.hover({ force: true });
        await expect(page.getByRole("tooltip")).toHaveText("Favorites limit reached");
    });
});
