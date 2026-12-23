import type { Page } from "@playwright/test";
import { assertLocalWeatherDatabase } from "../../../server/shared/local-database-guard";
import { DATABASE_URL } from "./local-api";

const createdAccountIds: string[] = [];

export interface FixedPlace {
    name: string;
    lat: number;
    lon: number;
}

export async function loginAsTestAccount(page: Page): Promise<string> {
    const response = await page.request.post("/api/v1/weather/auth/test-accounts");
    if (!response.ok()) throw new Error(`建立測試帳號失敗:${response.status()}`);
    const { id } = (await response.json()) as { id: string };
    createdAccountIds.push(id);
    return id;
}

export async function deleteTestAccounts(placeNamePattern?: string) {
    assertLocalWeatherDatabase(DATABASE_URL);
    process.env.DATABASE_URL = DATABASE_URL;
    const auth = await import("../../../server/modules/auth/testing");
    const weather = await import("../../../server/modules/weather/testing");
    for (const id of createdAccountIds.splice(0)) {
        await weather.deleteFavoritesOfPlayer(id);
        await auth.deletePlayerRows(id);
    }
    if (placeNamePattern) await weather.deletePlacesNamedLike(placeNamePattern);
}

export function addFavorite(page: Page, place: FixedPlace) {
    return page.request.post("/api/v1/weather/favorites", { data: place });
}
