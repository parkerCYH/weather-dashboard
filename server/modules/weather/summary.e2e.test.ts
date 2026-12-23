import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../app";
import { env } from "../../shared/env";
import { deletePlayerRows } from "../auth/testing";
import { openMeteoBody, resetWeatherRuntimeForTest } from "./testing";

const BASE = "/api/v1/weather";
const original = { ...env };
let aiRequests: { url: string; headers: Headers; body: string }[] = [];
const aiStatus = 500;
const createdIds: string[] = [];

beforeEach(() => {
  resetWeatherRuntimeForTest();
  aiRequests = [];
  env.TEST_ACCOUNTS_ENABLED = "true";
  process.env.AI_GATEWAY_API_KEY = "test-gateway-key";
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      if (request.url.includes("open-meteo") || request.url.startsWith(env.OPEN_METEO_URL ?? "-")) {
        return Response.json(openMeteoBody);
      }
      aiRequests.push({ url: request.url, headers: request.headers, body: await request.text() });
      return Response.json({ error: { message: "stubbed failure" } }, { status: aiStatus });
    }),
  );
});
afterEach(async () => {
  for (const id of createdIds.splice(0)) await deletePlayerRows(id);
  Object.assign(env, original);
  delete process.env.AI_GATEWAY_API_KEY;
  vi.unstubAllGlobals();
});

async function summary() {
  const account = await app.request(`${BASE}/auth/test-accounts`, { method: "POST" });
  createdIds.push(((await account.json()) as { id: string }).id);
  const cookie = (account.headers.get("set-cookie") ?? "").split(";")[0]!;
  return app.request(`${BASE}/summary?latitude=25.03&longitude=121.56`, { headers: { cookie } });
}

const modelOf = (request: (typeof aiRequests)[number]) =>
  `${request.url} ${[...request.headers.values()].join(" ")}`;

describe("AI 入口", () => {
  it("沒設定時走 gateway 與預設模型,失敗不改走 google", async () => {
    env.GOOGLE_GENERATIVE_AI_API_KEY = "google-key";
    env.AI_GOOGLE_MODEL = "gemini-test";
    expect((await summary()).status).toBe(503);
    expect(aiRequests).toHaveLength(1);
    expect(aiRequests[0]!.url).toContain("ai-gateway");
    expect(modelOf(aiRequests[0]!)).toContain("google/gemini-2.5-flash");
  });

  it("設 google 時走 google 與設定的模型,失敗不改走 gateway", async () => {
    env.AI_PROVIDER = "google";
    env.GOOGLE_GENERATIVE_AI_API_KEY = "google-key";
    env.AI_GOOGLE_MODEL = "gemini-test";
    expect((await summary()).status).toBe(503);
    expect(aiRequests).toHaveLength(1);
    expect(aiRequests[0]!.url).toContain("generativelanguage.googleapis.com");
    expect(aiRequests[0]!.url).toContain("gemini-test");
  });

  it.each(["GOOGLE_GENERATIVE_AI_API_KEY", "AI_GOOGLE_MODEL"] as const)(
    "設 google 卻少 %s:摘要暫時無法使用、有錯誤紀錄、天氣照常",
    async (missing) => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      env.AI_PROVIDER = "google";
      env.GOOGLE_GENERATIVE_AI_API_KEY = "google-key";
      env.AI_GOOGLE_MODEL = "gemini-test";
      env[missing] = undefined;
      const response = await summary();
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: "ai_unavailable" });
      expect(aiRequests).toHaveLength(0);
      expect(log).toHaveBeenCalled();
      log.mockRestore();
      expect((await app.request(`${BASE}/forecast?latitude=25.03&longitude=121.56`)).status).toBe(200);
    },
  );
});
