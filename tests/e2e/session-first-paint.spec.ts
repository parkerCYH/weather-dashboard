import { expect, test, type Page } from "@playwright/test";
import { addFavorite, deleteTestAccounts, loginAsTestAccount, type FixedPlace } from "./support/api";

const GUEST_NOTICE = "You are browsing as a guest";
const SESSION_URL = "**/api/v1/weather/auth/get-session";
const FAVORITES_URL = "**/api/v1/weather/favorites";
const DELAY_MS = 1000;
const COOKIE_NAMES = ["better-auth.session_token", "__Secure-better-auth.session_token"];
const places: FixedPlace[] = Array.from({ length: 10 }, (_, i) => ({
    name: `e2e-paint-${i}`,
    lat: 31 + i * 0.01,
    lon: 41 + i * 0.01,
}));
const viewports = [
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
];

async function delay(page: Page, url: string) {
    await page.route(url, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
        await route.continue();
    });
}

async function controlPositions(page: Page) {
    await page.evaluate(() => document.fonts.ready);
    const controls = [
        page.getByRole("button", { name: /^Search$/i }),
        page.getByRole("button", { name: /^Dropdown$/i }),
        page.getByRole("combobox").first(),
    ];
    return Promise.all(controls.map((control) => control.boundingBox()));
}

async function seedGuestFavorites(page: Page, count: number) {
    const favorites = places.slice(0, count).map((place, i) => ({
        ...place,
        osmType: "node",
        osmId: i + 1,
    }));
    await page.addInitScript((value) => localStorage.setItem("weather-guest-favorites", value), JSON.stringify({ state: { favorites }, version: 0 }));
}

async function expectStableControls(page: Page, signedIn: boolean, favoriteCount: number) {
    await delay(page, SESSION_URL);
    await delay(page, FAVORITES_URL);
    const sessionResponse = page.waitForResponse(SESSION_URL);
    await page.goto("/");
    const before = await controlPositions(page);
    await expect(page.getByTestId("player-name")).toBeHidden();
    await sessionResponse;
    if (signedIn) await expect(page.getByTestId("player-name")).toBeVisible();
    if (favoriteCount === 0) await expect(page.getByText("你還沒有收藏的地點")).toBeVisible();
    else await expect(page.getByText(places[favoriteCount - 1].name)).toBeVisible();
    expect(await controlPositions(page)).toEqual(before);
}

test.describe("first paint follows the session cookie", () => {
    test.afterAll(() => deleteTestAccounts("e2e-paint-%"));

    for (const name of COOKIE_NAMES) {
        test(`HTML with ${name} has no guest content`, async ({ request }) => {
            for (const path of ["/", "/weather-dashboard?lat=31&lon=41&city=x"]) {
                const response = await request.get(path, { headers: { cookie: `${name}=x` } });
                const html = await response.text();
                expect(response.ok()).toBe(true);
                expect(html).not.toContain(GUEST_NOTICE);
                expect(html).not.toContain("Sign in");
            }
        });
    }

    test("HTML without a cookie has guest content", async ({ request }) => {
        const html = await (await request.get("/")).text();
        expect(html).toContain(GUEST_NOTICE);
        expect(html).toContain("Sign in");
    });

    for (const viewport of viewports) {
        for (const count of [0, 3, 10]) {
            test(`signed in, ${count} favorites, width ${viewport.width}: controls do not move`, async ({ page }) => {
                await page.setViewportSize(viewport);
                await loginAsTestAccount(page);
                for (const place of places.slice(0, count)) expect((await addFavorite(page, place)).ok()).toBe(true);
                await expectStableControls(page, true, count);
            });
        }
        for (const count of [0, 3]) {
            test(`guest, ${count} favorites, width ${viewport.width}: controls do not move`, async ({ page }) => {
                await page.setViewportSize(viewport);
                await seedGuestFavorites(page, count);
                await expectStableControls(page, false, count);
            });
        }
    }

    test("holding Search while the session arrives still opens the search box", async ({ page }) => {
        await loginAsTestAccount(page);
        let release = () => {};
        const released = new Promise<void>((resolve) => (release = resolve));
        await page.route(SESSION_URL, async (route) => {
            await released;
            await route.continue();
        });
        const sessionRequest = page.waitForRequest(SESSION_URL);
        await page.goto("/");
        await sessionRequest;
        await page.getByRole("button", { name: /^Search$/i }).hover();
        await page.mouse.down();
        release();
        await expect(page.getByTestId("player-name")).toBeVisible();
        await page.mouse.up();
        await expect(page.getByPlaceholder(/Search a place/i)).toBeVisible();
    });

    test("an expired cookie ends up as a guest", async ({ page, baseURL }) => {
        await page.context().addCookies([{ name: COOKIE_NAMES[0], value: "expired", url: baseURL }]);
        await page.goto("/");
        await expect(page.getByText(GUEST_NOTICE)).toBeVisible();
        await expect(page.getByText("Guest", { exact: true })).toBeVisible();
        await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
    });
});
