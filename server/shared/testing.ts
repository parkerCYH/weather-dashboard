import { Client } from "pg";
import { applyMigrations } from "../../scripts/apply-migrations";

const DATABASE = "weather_health";

async function connect(url: string) {
  const client = new Client({ connectionString: url });
  await client.connect();
  return client;
}

async function run(url: string, ...statements: string[]) {
  const client = await connect(url);
  try {
    for (const statement of statements) await client.query(statement);
  } finally {
    await client.end();
  }
}

export async function createMigratedHealthDatabase(adminUrl: string) {
  const target = new URL(adminUrl);
  target.pathname = `/${DATABASE}`;
  const url = target.href;
  const drop = `drop database if exists ${DATABASE} with (force)`;
  await run(adminUrl, drop, `create database ${DATABASE}`);
  await applyMigrations(url);

  return {
    url,
    removeLastAppliedMigration: () =>
      run(
        url,
        "delete from drizzle.__drizzle_migrations where created_at = (select max(created_at) from drizzle.__drizzle_migrations)",
      ),
    addUnknownMigration: () =>
      run(url, "insert into drizzle.__drizzle_migrations (hash, created_at) values ('newer', 9999999999999)"),
    async lockMigrationTable() {
      const blocker = await connect(url);
      await blocker.query("begin");
      await blocker.query("lock table drizzle.__drizzle_migrations in access exclusive mode");
      return () => blocker.end();
    },
    drop: () => run(adminUrl, drop),
  };
}
