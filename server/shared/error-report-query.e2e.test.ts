import { createHmac } from "node:crypto";
import * as Sentry from "@sentry/node";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../app";
import { resetWeatherRuntimeForTest } from "../modules/weather/testing";

vi.mock("@sentry/node", () => ({ init: vi.fn(), captureEvent: vi.fn(), flush: vi.fn(async () => true) }));
vi.mock("./env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./env")>();
  return { env: { ...actual.env, SENTRY_DSN: "https://key@example.invalid/1" } };
});

const printed: unknown[][] = [];
const output = () => printed.flat().map((value) => (value instanceof Error ? `${value.stack} ${JSON.stringify(value)} ${String(value.cause)}` : String(value))).join("\n");

describe("資料庫真的出錯時的紀錄", () => {
  beforeEach(() => {
    printed.length = 0;
    vi.mocked(Sentry.captureEvent).mockClear();
    for (const method of ["error", "warn", "log", "info"] as const) {
      vi.spyOn(console, method).mockImplementation((...values) => void printed.push(values));
    }
  });
  afterEach(() => vi.restoreAllMocks());

  it("API 的查詢錯誤:有錯誤代碼,沒有參數值", async () => {
    resetWeatherRuntimeForTest();
    const q = encodeURIComponent("SECRET王小明987654322\nSECRET 'a' \"b\"\u0000");
    const res = await app.request(`/api/v1/weather/places/search?q=${q}`, { headers: { "x-forwarded-for": "192.0.2.41" } });
    expect(res.status).toBe(500);
    const sent = JSON.stringify(vi.mocked(Sentry.captureEvent).mock.calls);
    expect(sent).toContain("code=22021");
    expect(output()).toContain("code=22021");
    for (const leak of ["SECRET", "王小明", "987654322", "params:"]) {
      expect(sent).not.toContain(leak);
      expect(output()).not.toContain(leak);
    }
  });

  it("登入元件自己印的查詢錯誤也沒有參數值", async () => {
    const token = "SECRET\u0000";
    const signature = createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(token).digest("base64");
    const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${signature}`)}`;
    await app.request("/api/v1/weather/auth/get-session", { headers: { cookie } });
    expect(output()).toContain("22021");
    for (const leak of ["SECRET", "params:"]) expect(output()).not.toContain(leak);
  });
});
