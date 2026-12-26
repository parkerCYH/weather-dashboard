import { attachDatabasePool } from "@vercel/functions";
import journal from "../../drizzle/meta/_journal.json";
import { createPool } from "./db";
import { databaseErrorCode } from "./error-scrub";

export const HEALTH_DATABASE_TIMEOUT_MS = 2000;

const pool = createPool({
  max: 1,
  connectionTimeoutMillis: HEALTH_DATABASE_TIMEOUT_MS,
  query_timeout: HEALTH_DATABASE_TIMEOUT_MS,
});

pool.on("error", (error) => console.error(`health 資料庫連線中斷。錯誤代碼 ${databaseErrorCode(error)}`));

attachDatabasePool(pool);

async function lastAppliedMigration() {
  try {
    const { rows } = await pool.query<{ created_at: string }>(
      "select created_at from drizzle.__drizzle_migrations order by created_at desc limit 1",
    );
    if (!rows[0]) return null;
    const appliedAt = Number(rows[0].created_at);
    return journal.entries.find((entry) => entry.when === appliedAt)?.tag ?? "unknown";
  } catch (error) {
    console.error(`health 查 migration 失敗。錯誤代碼 ${databaseErrorCode(error)}`);
    return null;
  }
}

export async function migrationStatus() {
  return {
    databaseMigration: await lastAppliedMigration(),
    codeMigration: journal.entries.at(-1)?.tag ?? null,
  };
}
