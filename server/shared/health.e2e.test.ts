import { readFileSync } from "node:fs";
import { createServer, type AddressInfo, type Socket } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createMigratedHealthDatabase } from "./testing";

let database: Awaited<ReturnType<typeof createMigratedHealthDatabase>>;
const tags: string[] = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8")).entries.map(
  (entry: { tag: string }) => entry.tag,
);
const latest = tags.at(-1);

async function health(databaseUrl: string) {
  vi.stubEnv("DATABASE_URL", databaseUrl);
  vi.resetModules();
  const { default: app } = await import("../app");
  const startedAt = Date.now();
  const response = await app.request("/api/v1/weather/health");
  const elapsed = Date.now() - startedAt;
  const text = await response.text();
  vi.unstubAllEnvs();
  return { status: response.status, elapsed, text, body: JSON.parse(text) };
}

function expectDatabaseUnavailable(result: Awaited<ReturnType<typeof health>>) {
  expect(result.status).toBe(200);
  expect(result.elapsed).toBeLessThan(5000);
  expect(result.body).toEqual({
    status: "ok",
    commit: "test-commit-sha",
    node: process.versions.node,
    databaseMigration: null,
    codeMigration: latest,
  });
  for (const secret of ["postgres://", "127.0.0.1", "localhost", "secret-password"]) {
    expect(result.text).not.toContain(secret);
  }
}

beforeAll(async () => {
  database = await createMigratedHealthDatabase(process.env.DATABASE_URL!);
});

afterAll(async () => {
  await database.drop();
});

describe("health", () => {
  it("migration 都跑完時,兩個名稱都是 drizzle/ 最後一支,並回報正在跑的 Node 版本", async () => {
    const result = await health(database.url);
    expect(result.status).toBe(200);
    expect(result.body).toEqual({
      status: "ok",
      commit: "test-commit-sha",
      node: process.versions.node,
      databaseMigration: latest,
      codeMigration: latest,
    });
  });

  it("資料庫少跑最後一支時,兩個名稱不同", async () => {
    await database.removeLastAppliedMigration();
    const result = await health(database.url);
    expect(result.body.databaseMigration).toBe(tags.at(-2));
    expect(result.body.codeMigration).toBe(latest);
  });

  it("資料庫套到這版程式不認得的 migration 時回 unknown", async () => {
    await database.addUnknownMigration();
    const result = await health(database.url);
    expect(result.body.databaseMigration).toBe("unknown");
  });

  it("查詢卡住時在時間上限內回 null", async () => {
    const release = await database.lockMigrationTable();
    try {
      expectDatabaseUnavailable(await health(database.url));
    } finally {
      await release();
    }
  });

  it("資料庫拒絕連線時回 null", async () => {
    expectDatabaseUnavailable(await health("postgres://weather:secret-password@127.0.0.1:1/weather_dashboard"));
  });

  it("資料庫接了連線卻不回應時,在時間上限內回 null", async () => {
    const sockets: Socket[] = [];
    const silent = createServer((socket) => sockets.push(socket));
    await new Promise<void>((done) => silent.listen(0, "127.0.0.1", done));
    const { port } = silent.address() as AddressInfo;
    try {
      expectDatabaseUnavailable(await health(`postgres://weather:secret-password@127.0.0.1:${port}/weather_dashboard`));
    } finally {
      sockets.forEach((socket) => socket.destroy());
      silent.close();
    }
  });

  it("沒有設定 DATABASE_URL 時回 null", async () => {
    expectDatabaseUnavailable(await health(""));
  });
});
