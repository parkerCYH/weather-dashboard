import { defineConfig, devices } from "@playwright/test";
import { API_URL, DATABASE_URL, OPEN_METEO_STUB_URL, WEB_URL, assertLocalApiUrl } from "./tests/e2e/support/local-api";

const apiUrl = assertLocalApiUrl(API_URL);
const webUrl = new URL(WEB_URL);
const stubUrl = assertLocalApiUrl(OPEN_METEO_STUB_URL);

export default defineConfig({
    testDir: "./tests/e2e",
    globalSetup: "./tests/e2e/support/global-setup.ts",
    fullyParallel: false,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    workers: 1,
    reporter: "list",
    use: {
        baseURL: webUrl.origin,
        trace: "on-first-retry",
    },
    projects: [
        {
            name: "chromium",
            use: { ...devices["Desktop Chrome"] },
        },
    ],
    webServer: [
        {
            command: "pnpm exec tsx tests/e2e/support/open-meteo-stub.ts",
            url: `${stubUrl.origin}/health`,
            reuseExistingServer: false,
            timeout: 30_000,
            env: { OPEN_METEO_STUB_PORT: stubUrl.port },
        },
        {
            command: "pnpm exec tsx --env-file=.env src/index.ts",
            cwd: "../parker-api",
            url: `${apiUrl.origin}/health`,
            reuseExistingServer: false,
            timeout: 60_000,
            env: {
                PORT: apiUrl.port,
                BETTER_AUTH_SECRET: "e2e-fake-better-auth-secret-not-real-0000",
                BETTER_AUTH_URL: apiUrl.origin,
                OPEN_METEO_URL: `${stubUrl.origin}/v1/forecast`,
                HOUSE_PLAYER_ENABLED: "true",
                EVE_DOUBLE_ENABLED: "true",
                EVE_TO_PARKER_KEY: "e2e-fake-eve-to-parker-key-not-real",
                PARKER_API_BASE_URL: apiUrl.origin,
                AUTH_APP_DOMAINS: JSON.stringify({
                    [webUrl.host]: { app: "weather", redirectUrl: `${webUrl.origin}/login/callback` },
                }),
            },
        },
        {
            command: `pnpm db:migrate && pnpm exec next dev -p ${webUrl.port}`,
            url: webUrl.origin,
            reuseExistingServer: false,
            timeout: 120_000,
            env: {
                NEXT_PUBLIC_PARKER_API_URL: apiUrl.origin,
                DATABASE_URL,
                OPEN_METEO_URL: `${stubUrl.origin}/v1/forecast`,
                KV_REST_API_URL: "",
                KV_REST_API_TOKEN: "",
                SENTRY_DSN: "",
            },
        },
    ],
});
