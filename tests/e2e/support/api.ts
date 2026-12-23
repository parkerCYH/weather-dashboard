import type { Page } from "@playwright/test";

export interface FixedPlace {
    name: string;
    lat: number;
    lon: number;
}

export async function loginAsTestAccount(page: Page): Promise<string> {
    const response = await page.request.post("/api/v1/weather/auth/test-accounts");
    if (!response.ok()) throw new Error(`建立測試帳號失敗:${response.status()}`);
    return ((await response.json()) as { id: string }).id;
}

export function addFavorite(page: Page, place: FixedPlace) {
    return page.request.post("/api/v1/weather/favorites", { data: place });
}
