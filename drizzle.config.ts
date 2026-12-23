import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./server/modules/*/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://weather:weather@localhost:5434/weather_dashboard",
  },
});
