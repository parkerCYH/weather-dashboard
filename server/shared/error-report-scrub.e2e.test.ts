import * as Sentry from "@sentry/node";
import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../app";
import { resetWeatherRuntimeForTest } from "../modules/weather/testing";
import { MASK } from "./error-scrub";

vi.mock("@sentry/node", () => ({ init: vi.fn(), captureEvent: vi.fn(), flush: vi.fn(async () => true) }));
vi.mock("./env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./env")>();
  return { env: { ...actual.env, SENTRY_DSN: "https://key@example.invalid/1" } };
});

describe("error report scrubbing", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("masks user text quoted in the error and its cause before sending", async () => {
    resetWeatherRuntimeForTest();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", async () => {
      throw new Error('lookup "secret-user-text" failed', { cause: new Error("no match for 'secret-user-text'") });
    });
    const res = await app.request("/api/v1/weather/places/search?q=secret-user-text", {
      headers: { "x-forwarded-for": "192.0.2.40" },
    });
    expect(res.status).toBe(500);
    expect(Sentry.captureEvent).toHaveBeenCalledTimes(1);
    const event = vi.mocked(Sentry.captureEvent).mock.calls[0]![0];
    expect(event.tags).toMatchObject({ app: "weather", route: "/api/v1/weather/places/search" });
    expect(event.exception?.values).toHaveLength(2);
    expect(JSON.stringify(event)).toContain(MASK);
    expect(JSON.stringify(event)).not.toContain("secret-user-text");
  });
});
