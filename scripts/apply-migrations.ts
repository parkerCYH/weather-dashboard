import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { databaseErrorCode } from "../server/shared/error-scrub";

export async function applyMigrations(url: string) {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await migrate(drizzle(client), { migrationsFolder: resolve(import.meta.dirname, "../drizzle") });
  } finally {
    await client.end();
  }
}

export async function applyMigrationsAndReport(url: string) {
  try {
    await applyMigrations(url);
    console.log("migration 完成");
  } catch (error) {
    console.error(`migration 失敗。錯誤代碼 ${databaseErrorCode(error)}`);
    process.exitCode = 1;
  }
}
