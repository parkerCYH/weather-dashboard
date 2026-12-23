import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "./env";

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  idleTimeoutMillis: 5000,
});

if (!env.DATABASE_URL) {
  pool.connect = () => Promise.reject(new Error("DATABASE_URL is not set"));
}

attachDatabasePool(pool);

export const db = drizzle(pool);
