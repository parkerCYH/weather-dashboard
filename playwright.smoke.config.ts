import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
    testDir: "./e2e-smoke",
    fullyParallel: true,
    workers: 3,
    outputDir: "./test-results-smoke",
    reporter: [["list"]],
    use: {
        baseURL: process.env.SMOKE_WEATHER_URL ?? "https://weather-dashboard-nine-omega.vercel.app",
    },
    projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
