import { afterEach, beforeEach, describe, expect, it } from "vitest";
import app from "../../app";
import { env } from "../../shared/env";
import { deletePlayerRows } from "../auth/testing";
import { deleteFavoritesOfPlayer, deletePlacesNamedLike } from "./testing";

const BASE = "/api/v1/weather";
const original = { ...env };
const createdIds: string[] = [];
const tag = `T210-${Date.now()}`;

beforeEach(() => {
  env.TEST_ACCOUNTS_ENABLED = "true";
});
afterEach(async () => {
  Object.assign(env, original);
  for (const id of createdIds.splice(0)) {
    await deleteFavoritesOfPlayer(id);
    await deletePlayerRows(id);
  }
  await deletePlacesNamedLike(`${tag}%`);
});

async function signIn() {
  const response = await app.request(`${BASE}/auth/test-accounts`, { method: "POST" });
  const { id } = (await response.json()) as { id: string };
  createdIds.push(id);
  return { cookie: (response.headers.get("set-cookie") ?? "").split(";")[0]! };
}

const place = (n: number) => ({ name: `${tag} ${n}`, lat: 10 + n, lon: 20 });

const add = (cookie: string, n: number) =>
  app.request(`${BASE}/favorites`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify(place(n)),
  });

const list = async (cookie: string) => app.request(`${BASE}/favorites`, { headers: { cookie } });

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
