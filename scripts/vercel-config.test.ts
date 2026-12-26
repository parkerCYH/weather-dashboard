import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const config = JSON.parse(readFileSync("vercel.json", "utf8"));

describe("vercel.json", () => {
    it("buildCommand 先 build,過了才跑 migration", () => {
        expect(config.buildCommand).toBe("pnpm build && pnpm db:migrate:deploy");
    });

    it("分支部署設定只有 production 是 true,其餘用 ** 關掉", () => {
        expect(config.git.deploymentEnabled).toEqual({ "**": false, production: true });
    });
});
