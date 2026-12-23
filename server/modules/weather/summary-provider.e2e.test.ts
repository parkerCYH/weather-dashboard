import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../app";
import { env } from "../../shared/env";
import { deletePlayerRows } from "../auth/testing";
import { openMeteoBody, resetWeatherRuntimeForTest } from "./testing";

const BASE = "/api/v1/weather";
const original = { ...env };
const createdIds: string[] = [];
let aiRequests: { url: string; headers: Headers; body: string }[] = [];

const gatewayReply = {
  content: [{ type: "text", text: " 今天適合出門 " }],
  finishReason: { unified: "stop", raw: "stop" },
  usage: { inputTokens: { total: 1 }, outputTokens: { total: 1 } },
  warnings: [],
};
const googleReply = {
  candidates: [{ content: { role: "model", parts: [{ text: " 今天適合出門 " }] }, finishReason: "STOP" }],
  usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
};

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
      return Response.json(request.url.includes("generativelanguage") ? googleReply : gatewayReply);
    }),
  );
});
afterEach(async () => {
  for (const id of createdIds.splice(0)) await deletePlayerRows(id);
  Object.assign(env, original);
  delete process.env.AI_GATEWAY_API_KEY;
  vi.unstubAllGlobals();
});

async function signIn() {
  const account = await app.request(`${BASE}/auth/test-accounts`, { method: "POST" });
  createdIds.push(((await account.json()) as { id: string }).id);
  return (account.headers.get("set-cookie") ?? "").split(";")[0]!;
}

const summary = (cookie: string) =>
  app.request(`${BASE}/summary?latitude=25.03&longitude=121.56`, { headers: { cookie } });

describe("AI 入口:成功回應與設定的模型", () => {
  it("設 gateway 加指定模型:打 gateway 的那個模型,回摘要並快取", async () => {
    env.AI_PROVIDER = "gateway";
    env.AI_GATEWAY_MODEL = "google/gemini-qa-model";
    const cookie = await signIn();

    const first = await summary(cookie);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ summary: "今天適合出門", cached: false });
    expect(await (await summary(cookie)).json()).toEqual({ summary: "今天適合出門", cached: true });

    expect(aiRequests).toHaveLength(1);
    expect(aiRequests[0]!.url).toContain("ai-gateway");
    expect([...aiRequests[0]!.headers.values()]).toContain("google/gemini-qa-model");
    expect(aiRequests[0]!.body).toContain("你是一位用繁體中文播報天氣的助手");
  });

  it("設 google:打 google 的那個模型,回摘要", async () => {
    env.AI_PROVIDER = "google";
    env.GOOGLE_GENERATIVE_AI_API_KEY = "google-key";
    env.AI_GOOGLE_MODEL = "gemini-qa-model";

    const response = await summary(await signIn());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ summary: "今天適合出門", cached: false });
    expect(aiRequests).toHaveLength(1);
    expect(aiRequests[0]!.url).toContain("generativelanguage.googleapis.com");
    expect(aiRequests[0]!.url).toContain("models/gemini-qa-model");
  });
});
