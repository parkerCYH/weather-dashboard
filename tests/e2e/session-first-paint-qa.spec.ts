import { expect, test, type Page } from "@playwright/test";
import { addFavorite, deleteTestAccounts, loginAsTestAccount, type FixedPlace } from "./support/api";

const GUEST_NOTICE = "You are browsing as a guest";
const GUEST_BADGE = />Guest</;
const SESSION_URL = "**/api/v1/weather/auth/get-session";
const FAVORITES_URL = "**/api/v1/weather/favorites";
const DASHBOARD_PATH = "/weather-dashboard?lat=31&lon=41&city=x";
const places: FixedPlace[] = Array.from({ length: 10 }, (_, i) => ({
    name: `e2e-paintqa-${i}`,
    lat: 32 + i * 0.01,
    lon: 42 + i * 0.01,
}));
const viewports = [
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
];

async function delay(page: Page, url: string) {
    await page.route(url, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await route.continue();
    });
}

async function recordControlPositions(page: Page) {
    await page.addInitScript(() => {
        const seen: string[] = [];
        (window as unknown as { seenPositions: string[] }).seenPositions = seen;
        const sample = () => {
            const buttons = Array.from(document.querySelectorAll("button"));
            const controls = [
                buttons.find((button) => button.textContent?.trim() === "Search"),
                buttons.find((button) => button.textContent?.trim() === "Dropdown"),
                document.querySelector('[role="combobox"]'),
            ];
            if (document.readyState === "complete" && controls.every(Boolean)) {
                const position = JSON.stringify(controls.map((control) => {
                    const { x, y, width, height } = control!.getBoundingClientRect();
                    return [x, y, width, height];
                }));
                if (!seen.includes(position)) seen.push(position);
            }
            requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
    });
}

function seenPositions(page: Page) {
    return page.evaluate(() => (window as unknown as { seenPositions: string[] }).seenPositions);
}

async function seedGuestFavorites(page: Page, count: number) {
    const favorites = places.slice(0, count).map((place, i) => ({ ...place, osmType: "node", osmId: i + 1 }));
    await page.addInitScript((value) => localStorage.setItem("weather-guest-favorites", value), JSON.stringify({ state: { favorites }, version: 0 }));
}

async function expectOnePositionEveryFrame(page: Page, signedIn: boolean, favoriteCount: number) {
    await delay(page, SESSION_URL);
    await delay(page, FAVORITES_URL);
    await recordControlPositions(page);
    const sessionResponse = page.waitForResponse(SESSION_URL);
    await page.goto("/");
    await sessionResponse;
    if (signedIn) await expect(page.getByTestId("player-name")).toBeVisible();
    if (favoriteCount === 0) await expect(page.getByText("你還沒有收藏的地點")).toBeVisible();
    else await expect(page.getByText(places[favoriteCount - 1].name)).toBeVisible();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await seenPositions(page)).toHaveLength(1);
}

test.describe("#225 QA acceptance", () => {
    test.afterAll(() => deleteTestAccounts("e2e-paintqa-%"));

    test("signed in: first HTML of home and dashboard has no guest notice, Guest or Sign in", async ({ page }) => {
        await loginAsTestAccount(page);
        for (const path of ["/", DASHBOARD_PATH]) {
            const response = await page.request.get(path);
            const html = await response.text();
            expect(response.ok()).toBe(true);
            expect(html).toContain("Parker Dashboard");
            expect(html).not.toContain(GUEST_NOTICE);
            expect(html).not.toContain("Sign in");
            expect(html).not.toMatch(GUEST_BADGE);
        }
    });

    test("no cookie: first HTML has guest notice, Guest and Sign in", async ({ request }) => {
        const html = await (await request.get("/")).text();
        expect(html).toContain(GUEST_NOTICE);
        expect(html).toContain("Sign in");
        expect(html).toMatch(GUEST_BADGE);
    });

    for (const path of ["/", DASHBOARD_PATH]) {
        test(`signed in: header right side of ${path} stays empty until the name arrives`, async ({ page }) => {
            await loginAsTestAccount(page);
            let release = () => {};
            const released = new Promise<void>((resolve) => (release = resolve));
            await page.route(SESSION_URL, async (route) => {
                await released;
                await route.continue();
            });
            const sessionRequest = page.waitForRequest(SESSION_URL);
            await page.goto(path);
            await sessionRequest;
            await expect(page.locator("header")).toHaveText("Parker Dashboard");
            release();
            await expect(page.getByTestId("player-name")).toBeVisible();
        });
    }

    for (const viewport of viewports) {
        for (const count of [0, 3, 10]) {
            test(`signed in, ${count} favorites, width ${viewport.width}: controls stay put on every frame`, async ({ page }) => {
                await page.setViewportSize(viewport);
                await loginAsTestAccount(page);
                for (const place of places.slice(0, count)) expect((await addFavorite(page, place)).ok()).toBe(true);
                await expectOnePositionEveryFrame(page, true, count);
            });
        }
        for (const count of [0, 3]) {
            test(`guest, ${count} favorites, width ${viewport.width}: controls stay put on every frame`, async ({ page }) => {
                await page.setViewportSize(viewport);
                await seedGuestFavorites(page, count);
                await expectOnePositionEveryFrame(page, false, count);
            });
        }
    }

    test("a real login whose account is gone ends up as a guest", async ({ page }) => {
        await loginAsTestAccount(page);
        await deleteTestAccounts();
        await page.goto("/");
        await expect(page.getByText(GUEST_NOTICE)).toBeVisible();
        await expect(page.getByText("Guest", { exact: true })).toBeVisible();
        await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
    });
});
