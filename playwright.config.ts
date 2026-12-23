import { defineConfig, devices } from "@playwright/test";
import { DATABASE_URL, OPEN_METEO_STUB_URL, WEB_URL, assertLocalApiUrl } from "./tests/e2e/support/local-api";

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
            command: `pnpm db:migrate && pnpm exec next dev -p ${webUrl.port}`,
            url: webUrl.origin,
            reuseExistingServer: false,
            timeout: 120_000,
            env: {
                APP_URL: webUrl.origin,
                BETTER_AUTH_SECRET: "e2e-fake-better-auth-secret-not-real-0000",
                PARKER_AUTH_URL: `${stubUrl.origin}/oauth2`,
                PARKER_CLIENT_ID: "weather-e2e",
                PARKER_CLIENT_SECRET: "e2e-fake-client-secret",
                TEST_ACCOUNTS_ENABLED: "true",
                AI_PROVIDER: "google",
                AI_GOOGLE_MODEL: "",
                GOOGLE_GENERATIVE_AI_API_KEY: "",
                AI_GATEWAY_API_KEY: "",
                DATABASE_URL,
                OPEN_METEO_URL: `${stubUrl.origin}/v1/forecast`,
                KV_REST_API_URL: "",
                KV_REST_API_TOKEN: "",
                SENTRY_DSN: "",
            },
        },
    ],
});
