import { defineConfig } from "vitest/config";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://weather:weather@localhost:5434/weather_dashboard";
process.env.VITEST_DB_URL = databaseUrl;

export default defineConfig({
    test: {
        environment: "node",
        globalSetup: ["./vitest.global-setup.ts"],
        include: ["server/**/*.test.ts"],
        testTimeout: 30_000,
        hookTimeout: 30_000,
        env: {
            DATABASE_URL: databaseUrl,
            KV_REST_API_URL: "",
            KV_REST_API_TOKEN: "",
            SENTRY_DSN: "",
            VERCEL_ENV: "",
            VERCEL_GIT_COMMIT_SHA: "test-commit-sha",
        },
    },
});
