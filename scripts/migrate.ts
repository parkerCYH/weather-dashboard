import { assertLocalWeatherDatabase } from "../server/shared/local-database-guard";
import { applyMigrations } from "./apply-migrations";

const url = process.env.DATABASE_URL ?? "postgres://weather:weather@localhost:5434/weather_dashboard";
assertLocalWeatherDatabase(url);
await applyMigrations(url);
