import { describe, expect, it } from "vitest";
import { assertLocalWeatherDatabase, DatabaseGuardError } from "./local-database-guard";

describe("assertLocalWeatherDatabase", () => {
  it("allows the local weather_dashboard database", () => {
    expect(() =>
      assertLocalWeatherDatabase("postgres://parker:parker@localhost:5433/weather_dashboard"),
    ).not.toThrow();
    expect(() =>
      assertLocalWeatherDatabase("postgres://parker:parker@127.0.0.1:5432/weather_dashboard"),
    ).not.toThrow();
  });

  it("rejects a remote host", () => {
    expect(() =>
      assertLocalWeatherDatabase("postgres://u:p@ep-example.neon.tech/weather_dashboard"),
    ).toThrow(DatabaseGuardError);
    expect(() =>
      assertLocalWeatherDatabase("postgres://u:p@postgres:5432/weather_dashboard"),
    ).toThrow(DatabaseGuardError);
  });

  it("rejects a remote host given through url parameters", () => {
    expect(() =>
      assertLocalWeatherDatabase(
        "postgres://parker:parker@localhost:5433/weather_dashboard?host=remote.example.invalid",
      ),
    ).toThrow(DatabaseGuardError);
    expect(() =>
      assertLocalWeatherDatabase("postgres://parker:parker@localhost:5433/weather_dashboard?host=/tmp"),
    ).toThrow(DatabaseGuardError);
    expect(() =>
      assertLocalWeatherDatabase("postgres://parker:parker@localhost:5433/weather_dashboard?dbname=x"),
    ).not.toThrow();
  });

  it("rejects another database name on localhost", () => {
    expect(() =>
      assertLocalWeatherDatabase("postgres://parker:parker@localhost:5433/weather_dashboard_other"),
    ).toThrow(DatabaseGuardError);
    expect(() =>
      assertLocalWeatherDatabase("postgres://parker:parker@localhost:5433/postgres"),
    ).toThrow(DatabaseGuardError);
  });

  it("rejects a missing or malformed url", () => {
    expect(() => assertLocalWeatherDatabase(undefined)).toThrow(DatabaseGuardError);
    expect(() => assertLocalWeatherDatabase("not a url")).toThrow(DatabaseGuardError);
  });
});
