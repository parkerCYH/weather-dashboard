import type { Page } from "@playwright/test";

const HOURS = 168;
const DAYS = 7;

function filled(length: number, value: number) {
    return Array.from({ length }, () => value);
}

function units(keys: string[]) {
    return Object.fromEntries(keys.map((key) => [key, "-"]));
}

export function forecastFixture() {
    const hourly = {
        apparent_temperature: filled(HOURS, 24),
        dewpoint_2m: filled(HOURS, 15),
        is_day: filled(HOURS, 1),
        precipitation: filled(HOURS, 0),
        precipitation_probability: filled(HOURS, 10),
        rain: filled(HOURS, 0),
        relativehumidity_2m: filled(HOURS, 60),
        showers: filled(HOURS, 0),
        snow_depth: filled(HOURS, 0),
        snowfall: filled(HOURS, 0),
        temperature_2m: filled(HOURS, 25),
        time: Array.from({ length: HOURS }, (_, i) => 1_700_000_000 + i * 3600),
        uv_index: filled(HOURS, 3),
        uv_index_clear_sky: filled(HOURS, 4),
    };
    const daily = {
        apparent_temperature_max: filled(DAYS, 28),
        apparent_temperature_min: filled(DAYS, 20),
        sunrise: Array.from({ length: DAYS }, (_, i) => 1_700_000_000 + i * 86400),
        sunset: Array.from({ length: DAYS }, (_, i) => 1_700_040_000 + i * 86400),
        temperature_2m_max: filled(DAYS, 29),
        temperature_2m_min: filled(DAYS, 21),
        time: Array.from({ length: DAYS }, (_, i) => 1_700_000_000 + i * 86400),
        uv_index_clear_sky_max: filled(DAYS, 6),
        uv_index_max: filled(DAYS, 5),
        weathercode: filled(DAYS, 1),
    };
    return {
        current_weather: {
            is_day: 1,
            temperature: 25,
            time: 1_700_000_000,
            weathercode: 1,
            winddirection: 90,
            windspeed: 5,
        },
        daily,
        daily_units: units(Object.keys(daily)),
        elevation: 10,
        generationtime_ms: 1,
        hourly,
        hourly_units: units(Object.keys(hourly)),
        latitude: 25.05,
        longitude: 121.53,
        timezone: "Asia/Taipei",
        timezone_abbreviation: "CST",
        utc_offset_seconds: 28800,
    };
}

export async function mockForecast(page: Page, status = 200) {
    await page.route("**/weather/forecast**", (route) =>
        route.fulfill({
            status,
            contentType: "application/json",
            body: JSON.stringify(status === 200 ? forecastFixture() : { error: "rate_limited" }),
        }),
    );
}

export async function mockPlaceSearch(page: Page, places: Record<string, unknown>[]) {
    await page.route("**/weather/places/search**", (route) =>
        route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ results: places }),
        }),
    );
}
