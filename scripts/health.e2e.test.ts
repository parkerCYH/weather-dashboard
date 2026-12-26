import { readFileSync } from "node:fs";
import { createServer, type AddressInfo, type Socket } from "node:net";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { applyMigrations } from "./apply-migrations";

const DATABASE = "weather_health";
const originalUrl = process.env.DATABASE_URL!;
const admin = new Client({ connectionString: originalUrl });
const target = new URL(originalUrl);
target.pathname = `/${DATABASE}`;
const tags: string[] = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8")).entries.map(
  (entry: { tag: string }) => entry.tag,
);
const latest = tags.at(-1);

async function query(sql: string) {
  const client = new Client({ connectionString: target.href });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

async function health(databaseUrl: string) {
  vi.stubEnv("DATABASE_URL", databaseUrl);
  vi.resetModules();
  const { default: app } = await import("../server/app");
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
  await admin.connect();
  await admin.query(`drop database if exists ${DATABASE} with (force)`);
  await admin.query(`create database ${DATABASE}`);
  await applyMigrations(target.href);
});

afterAll(async () => {
  await admin.query(`drop database if exists ${DATABASE} with (force)`);
  await admin.end();
});

describe("health", () => {
  it("migration 都跑完時,兩個名稱都是 drizzle/ 最後一支,並回報正在跑的 Node 版本", async () => {
    const result = await health(target.href);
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
    await query(
      "delete from drizzle.__drizzle_migrations where created_at = (select max(created_at) from drizzle.__drizzle_migrations)",
    );
    const result = await health(target.href);
    expect(result.body.databaseMigration).toBe(tags.at(-2));
    expect(result.body.codeMigration).toBe(latest);
  });

  it("資料庫套到這版程式不認得的 migration 時回 unknown", async () => {
    await query("insert into drizzle.__drizzle_migrations (hash, created_at) values ('newer', 9999999999999)");
    const result = await health(target.href);
    expect(result.body.databaseMigration).toBe("unknown");
  });

  it("查詢卡住時在時間上限內回 null", async () => {
    const blocker = new Client({ connectionString: target.href });
    await blocker.connect();
    try {
      await blocker.query("begin");
      await blocker.query("lock table drizzle.__drizzle_migrations in access exclusive mode");
      expectDatabaseUnavailable(await health(target.href));
    } finally {
      await blocker.end();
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
