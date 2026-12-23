import { assertLocalWeatherDatabase } from "./server/shared/local-database-guard";
import { acquireTestRunLock } from "./server/shared/test-run-lock";

export default function setup() {
  assertLocalWeatherDatabase(process.env.VITEST_DB_URL);
  return acquireTestRunLock();
}
