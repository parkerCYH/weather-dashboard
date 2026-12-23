import * as Sentry from "@sentry/node";
import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../app";
import { resetWeatherRuntimeForTest, weatherRuntime } from "../modules/weather/testing";

vi.mock("@sentry/node", () => ({ init: vi.fn(), captureEvent: vi.fn(), flush: vi.fn(async () => true) }));
vi.mock("./env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./env")>();
  return { env: { ...actual.env, SENTRY_DSN: "https://key@example.invalid/1" } };
});

describe("error report", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("tags the app and leaves out what the user typed", async () => {
    resetWeatherRuntimeForTest();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", async () => new Response("boom", { status: 500 }));
    const res = await app.request("/api/v1/weather/places", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lat: 1, lon: 2, osmType: "node", osmId: "987654321", name: "secret-user-text" }),
    });
    expect(res.status).toBe(500);
    expect(weatherRuntime.store).toBeDefined();
    const event = vi.mocked(Sentry.captureEvent).mock.calls[0]![0];
    expect(event.tags).toMatchObject({ app: "weather", route: "/api/v1/weather/places" });
    expect(JSON.stringify(event)).not.toContain("secret-user-text");
  });
});
