import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../app";
import { env } from "../../shared/env";
import { upsertPlayer } from "./player";
import { findPlayerRows, findSessionExpiry, setSessionExpiry } from "./testing";

const BASE = "/api/v1/weather";
const original = { ...env };

beforeEach(() => {
  env.TEST_ACCOUNTS_ENABLED = "true";
});
afterEach(() => {
  Object.assign(env, original);
  vi.unstubAllGlobals();
});

const createAccount = () => app.request(`${BASE}/auth/test-accounts`, { method: "POST" });

async function signIn() {
  const response = await createAccount();
  const { id } = (await response.json()) as { id: string };
  const setCookie = response.headers.get("set-cookie") ?? "";
  return { id, setCookie, cookie: setCookie.split(";")[0]! };
}

const place = (n: number) => ({ name: `T210 ${n}`, lat: 10 + n, lon: 20 });

const add = (cookie: string, n: number) =>
  app.request(`${BASE}/favorites`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify(place(n)),
  });

const list = async (cookie: string) => app.request(`${BASE}/favorites`, { headers: { cookie } });

describe("測試帳號", () => {
  it.each([
    ["開關沒開", { TEST_ACCOUNTS_ENABLED: undefined }],
    ["正式站", { VERCEL_ENV: "production" }],
    ["資料庫不是本機", { DATABASE_URL: "postgres://u:p@db.example.com/weather_dashboard" }],
    ["資料庫名稱不對", { DATABASE_URL: "postgres://u:p@localhost:5434/other" }],
  ])("%s 時是 404", async (_name, override) => {
    Object.assign(env, override);
    expect((await createAccount()).status).toBe(404);
  });
});

describe("session", () => {
  it("cookie 是 httpOnly、Lax、30 天,登出後舊 cookie 回 401", async () => {
    const { cookie, setCookie } = await signIn();
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toContain("Max-Age=2592000");
    expect((await list(cookie)).status).toBe(200);

    const out = await app.request(`${BASE}/auth/sign-out`, {
      method: "POST",
      headers: { cookie, origin: "http://localhost:3004", "content-type": "application/json" },
      body: "{}",
    });
    expect(out.status).toBe(200);
    expect((await list(cookie)).status).toBe(401);
  });

  it("有在用會往後延,過期後回 401", async () => {
    const { id, cookie } = await signIn();
    const soon = new Date(Date.now() + 86400_000);
    await setSessionExpiry(id, soon);
    expect((await list(cookie)).headers.get("set-cookie")).toContain("Max-Age=2592000");
    expect((await findSessionExpiry(id)).getTime()).toBeGreaterThan(soon.getTime() + 27 * 86400_000);

    await setSessionExpiry(id, new Date(Date.now() - 1000));
    expect((await list(cookie)).status).toBe(401);
  });

  it("同一個編號再寫入只更新名字,不會多一筆", async () => {
    const { id } = await signIn();
    await upsertPlayer({ sub: id, email: `renamed-${id}@example.test`, name: "新名字" });
    expect(await findPlayerRows(id)).toMatchObject([{ name: "新名字" }]);
  });
});

describe("收藏", () => {
  it("第 11 個被擋,重複不多一筆,看不到也刪不掉別人的", async () => {
    const mine = await signIn();
    const other = await signIn();
    for (let n = 0; n < 10; n++) expect((await add(mine.cookie, n)).status).toBe(201);
    expect((await add(mine.cookie, 0)).status).toBe(200);
    expect((await add(mine.cookie, 10)).status).toBe(409);
    const body = (await (await list(mine.cookie)).json()) as { favorites: { id: string }[] };
    expect(body.favorites).toHaveLength(10);
    expect(await (await list(other.cookie)).json()).toEqual({ favorites: [] });

    const target = `${BASE}/favorites/${encodeURIComponent(body.favorites[0]!.id)}`;
    expect((await app.request(target, { method: "DELETE", headers: { cookie: other.cookie } })).status).toBe(404);
    expect((await app.request(target, { method: "DELETE", headers: { cookie: mine.cookie } })).status).toBe(204);
  });

  it("沒登入回 401", async () => {
    expect((await app.request(`${BASE}/favorites`)).status).toBe(401);
    expect((await app.request(`${BASE}/summary?latitude=25&longitude=121`)).status).toBe(401);
  });
});
