import { randomUUID } from "node:crypto";
import * as Sentry from "@sentry/node";
import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../../app";
import { PROVIDER_ID, upsertPlayer } from "./player";
import { deletePlayerRows } from "./testing";

vi.mock("@sentry/node", () => ({ init: vi.fn(), captureEvent: vi.fn(), flush: vi.fn(async () => true) }));
vi.mock("../../shared/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../shared/env")>();
  return { env: { ...actual.env, SENTRY_DSN: "https://key@example.invalid/1" } };
});

const BASE = "/api/v1/weather/auth";
const printed: unknown[][] = [];
const output = () => printed.flat().map((value) => (value instanceof Error ? `${value.stack} ${JSON.stringify(value)} ${String(value.cause)}` : String(value))).join("\n");
const ownerId = randomUUID();

afterEach(async () => {
  await deletePlayerRows(ownerId);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("登入端點沒接住的查詢錯誤", () => {
  it("callback 撞 Email 唯一鍵:有錯誤代碼,沒有參數值", async () => {
    const email = `SECRET.${ownerId}@example.test`;
    await upsertPlayer({ sub: ownerId, email, name: "SECRET王小明" });
    const started = await app.request(`${BASE}/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3004" },
      body: JSON.stringify({ provider: PROVIDER_ID, callbackURL: "/" }),
    });
    const { url } = (await started.json()) as { url: string };
    const state = new URL(url).searchParams.get("state")!;
    const cookie = started.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    vi.stubGlobal("fetch", async (input: string | URL | Request) =>
      Response.json(
        String(input instanceof Request ? input.url : input).endsWith("/token")
          ? { access_token: "fake", token_type: "Bearer" }
          : { sub: randomUUID(), email, name: "SECRET王小明" },
      ),
    );
    for (const method of ["error", "warn", "log", "info"] as const) {
      vi.spyOn(console, method).mockImplementation((...values) => void printed.push(values));
    }

    const response = await app.request(`${BASE}/callback/${PROVIDER_ID}?code=fake&state=${state}`, { headers: { cookie } });

    expect(response.status).toBe(500);
    const sent = JSON.stringify(vi.mocked(Sentry.captureEvent).mock.calls);
    expect(sent).toContain("code=23505 table=players constraint=players_email_unique");
    expect(output()).toContain("code=23505 table=players constraint=players_email_unique");
    for (const leak of ["SECRET", "王小明", "params:"]) {
      expect(sent).not.toContain(leak);
      expect(output()).not.toContain(leak);
    }
  });
});
