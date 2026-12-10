import { describe, expect, it } from "vitest";
import { shouldShowWarning } from "@/lib/warning";

function weather(overrides: { uv?: number; wind?: number; rain?: number[] } = {}) {
    return {
        daily: { uv_index_max: [overrides.uv ?? 0] },
        current_weather: { windspeed: overrides.wind ?? 0 },
        hourly: { precipitation: overrides.rain ?? Array.from({ length: 48 }, () => 0) },
    } as unknown as Root;
}

describe("shouldShowWarning", () => {
    it("三項都沒超過門檻時不顯示", () => {
        expect(shouldShowWarning(weather({ uv: 7, wind: 20, rain: [10] }))).toBe(false);
    });

    it("紫外線大於 7 顯示", () => {
        expect(shouldShowWarning(weather({ uv: 7.1 }))).toBe(true);
    });

    it("風速大於 20 顯示", () => {
        expect(shouldShowWarning(weather({ wind: 20.1 }))).toBe(true);
    });

    it("24 小時雨量大於 10mm 顯示", () => {
        expect(shouldShowWarning(weather({ rain: [5, 5.1] }))).toBe(true);
    });

    it("只加總前 24 小時的雨量", () => {
        const rain = [...Array.from({ length: 24 }, () => 0), 50];
        expect(shouldShowWarning(weather({ rain }))).toBe(false);
    });
});
