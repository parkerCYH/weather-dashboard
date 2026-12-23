import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { assertLocalWeatherDatabase } from "../server/shared/local-database-guard";

const url = process.env.DATABASE_URL ?? "postgres://weather:weather@localhost:5434/weather_dashboard";
assertLocalWeatherDatabase(url);
const client = new Client({ connectionString: url });
await client.connect();
try {
  await migrate(drizzle(client), { migrationsFolder: resolve(import.meta.dirname, "../drizzle") });
} finally {
  await client.end();
}
