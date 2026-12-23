import * as Sentry from "@sentry/node";
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../app";
import { env } from "../../shared/env";
import { deletePlayerRows } from "../auth/testing";
import { deletePlacesNamedLike, findPlaceRowsById, nominatimItem, resetWeatherRuntimeForTest, weatherRuntime } from "./testing";

vi.mock("@sentry/node", () => ({ init: vi.fn(), captureEvent: vi.fn(), flush: vi.fn(async () => true) }));
vi.mock("../../shared/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../shared/env")>();
  return { env: { ...actual.env, SENTRY_DSN: "https://key@example.invalid/1" } };
});

function randomOsmId() {
  return 900000000 + Math.floor(Math.random() * 99999999);
}

const ip = () => ({ "x-forwarded-for": randomUUID() });
const search = (query: string) => app.request(`/api/v1/weather/places/search?q=${query}`, { headers: ip() });
const resultsOf = async (res: Response) => ((await res.json()) as { results: { id: string; name: string }[] }).results;

describe("weather place search", () => {
  const fetchMock = vi.fn<(url: string) => Promise<Response>>();
  let tag = "";

  beforeEach(() => {
    tag = `search-test-${randomUUID()}`;
    resetWeatherRuntimeForTest();
    fetchMock.mockReset();
    vi.mocked(Sentry.captureEvent).mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    await deletePlacesNamedLike(`${tag}%`);
  });

  it("asks Nominatim once and stores all five new places", async () => {
    const osmIds = Array.from({ length: 5 }, randomOsmId);
    fetchMock.mockImplementation(async () => Response.json(osmIds.map((id, i) => nominatimItem(id, `${tag}-${i}`))));

    const res = await search(tag);

    expect(res.status).toBe(200);
    expect((await resultsOf(res)).map((place) => place.id)).toEqual(osmIds.map((id) => `node:${id}`));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (const id of osmIds) expect(await findPlaceRowsById(`node:${id}`)).toHaveLength(1);
  });

  it("answers the first search within 500 ms and keeps two Nominatim calls one second apart", async () => {
    weatherRuntime.nominatimIntervalMs = 1000;
    const calledAt: number[] = [];
    fetchMock.mockImplementation(async () => {
      calledAt.push(performance.now());
      return Response.json(Array.from({ length: 5 }, (_, i) => nominatimItem(randomOsmId(), `${tag}-${calledAt.length}-${i}`)));
    });

    const startedAt = performance.now();
    expect((await search(`${tag}-first`)).status).toBe(200);
    expect(performance.now() - startedAt).toBeLessThan(500);
    expect((await search(`${tag}-second`)).status).toBe(200);

    expect(calledAt).toHaveLength(2);
    expect(calledAt[1] - calledAt[0]).toBeGreaterThanOrEqual(995);
  });

  it("returns the stored name of an already saved place", async () => {
    const osmId = randomOsmId();
    fetchMock.mockImplementation(async () => Response.json([nominatimItem(osmId, `${tag}-old`)]));
    await search(`${tag}-old`);
    fetchMock.mockImplementation(async () => Response.json([nominatimItem(osmId, `${tag}-new`)]));

    const res = await search(`${tag}-new`);

    expect(res.status).toBe(200);
    expect((await resultsOf(res)).map((place) => place.name)).toEqual([`${tag}-old`]);
  });

  it("still returns the other places when one cannot be saved", async () => {
    const good = randomOsmId();
    const bad = randomOsmId();
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    fetchMock.mockImplementation(async () =>
      Response.json([nominatimItem(bad, `${tag}-\u0000`), nominatimItem(good, `${tag}-good`)]),
    );

    const res = await search(tag);

    expect(res.status).toBe(200);
    expect((await resultsOf(res)).map((place) => place.id)).toEqual([`node:${good}`]);
    expect(log).toHaveBeenCalledTimes(1);
    expect(Sentry.captureEvent).toHaveBeenCalledTimes(1);
    const event = vi.mocked(Sentry.captureEvent).mock.calls[0]![0];
    expect(event.tags).toMatchObject({ route: "/api/v1/weather/places/search", status_code: "200" });
    expect(JSON.stringify(event)).not.toContain(tag);
  });

  describe.each(["places", "favorites"])("POST /%s verification", (resource) => {
    const originalTestAccounts = env.TEST_ACCOUNTS_ENABLED;
    let playerId = "";
    let cookie = "";

    beforeEach(async () => {
      env.TEST_ACCOUNTS_ENABLED = "true";
      const response = await app.request("/api/v1/weather/auth/test-accounts", { method: "POST" });
      playerId = ((await response.json()) as { id: string }).id;
      cookie = (response.headers.get("set-cookie") ?? "").split(";")[0]!;
    });

    afterEach(async () => {
      env.TEST_ACCOUNTS_ENABLED = originalTestAccounts;
      await deletePlayerRows(playerId);
    });

    it.each([
      ["an unknown OSM id", []],
      ["a name that differs", [nominatimItem(1, "another name")]],
    ])("rejects %s with 400 and stores nothing", async (_, found) => {
      const osmId = randomOsmId();
      fetchMock.mockImplementation(async () => Response.json(found.map((item) => ({ ...item, osm_id: osmId }))));
      const place = { osmType: "node", osmId: String(osmId), name: `${tag}-fake`, lat: 25, lon: 121 };

      const res = await app.request(`/api/v1/weather/${resource}`, {
        method: "POST",
        headers: { ...ip(), cookie, "content-type": "application/json" },
        body: JSON.stringify(place),
      });

      expect(res.status).toBe(400);
      expect(await findPlaceRowsById(`node:${osmId}`)).toHaveLength(0);
    });
  });
});
