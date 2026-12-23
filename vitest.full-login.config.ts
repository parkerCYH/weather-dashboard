import { defineConfig } from "vitest/config";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://weather:weather@localhost:5434/weather_dashboard";
process.env.VITEST_DB_URL = databaseUrl;

export default defineConfig({
    test: {
        environment: "node",
        globalSetup: ["./vitest.global-setup.ts"],
        include: ["tests/full-login/**/*.test.ts", "scripts/**/*.full-login.test.ts"],
        testTimeout: 30_000,
        hookTimeout: 60_000,
        env: {
            DATABASE_URL: databaseUrl,
            KV_REST_API_URL: "",
            KV_REST_API_TOKEN: "",
            SENTRY_DSN: "",
            APP_URL: "http://localhost:3004",
            BETTER_AUTH_SECRET: "test-secret-0123456789abcdef0123456789",
            PARKER_AUTH_URL: "http://localhost:3002/api/v1/auth/better/oauth2",
            TEST_ACCOUNTS_ENABLED: "",
            VERCEL_ENV: "",
        },
    },
});
