import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        environment: "node",
        include: ["server/shared/**/*.test.ts"],
        exclude: ["server/shared/**/*.e2e.test.ts"],
    },
});
