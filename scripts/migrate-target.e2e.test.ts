import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const DATABASE = "weather_migrate_target_failure";
const admin = new Client({ connectionString: process.env.DATABASE_URL });
const target = new URL(process.env.DATABASE_URL!);
target.pathname = `/${DATABASE}`;

beforeAll(async () => {
  await admin.connect();
  await admin.query(`drop database if exists ${DATABASE}`);
  await admin.query(`create database ${DATABASE}`);
  const client = new Client({ connectionString: target.href });
  await client.connect();
  await client.query("create schema weather");
  await client.end();
});

afterAll(async () => {
  await admin.query(`drop database if exists ${DATABASE}`);
  await admin.end();
});

describe("migrate-target", () => {
  it("連得上但中途失敗時印出資料庫錯誤代碼,不印連線字串", async () => {
    const error = await promisify(execFile)("node_modules/.bin/tsx", ["scripts/migrate-target.ts"], {
      env: { ...process.env, MIGRATE_TARGET_DATABASE_URL: target.href },
    }).then(() => null, (failure: { code: number; stdout: string; stderr: string }) => failure);
    expect(error?.code).toBe(1);
    const output = `${error?.stdout}${error?.stderr}`;
    expect(output).toContain("錯誤代碼 42P06");
    expect(output).not.toContain("postgres://");
    expect(output).not.toContain(target.password);
  });
});
