import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../app";
import { deletePlaceById, findPlaceRowsById, openMeteoBody, resetWeatherRuntimeForTest } from "./testing";

const HOUR_START = new Date("2027-01-01T10:00:00.000Z");
const MINUTE = 60_000;

function nominatimBody(osmId: number, name: string) {
  return [
    { osm_type: "node", osm_id: osmId, display_name: name, class: "place", type: "city", lat: "25.0330", lon: "121.5654" },
  ];
}

describe("weather acceptance", () => {
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
  const createdPlaceIds: string[] = [];

  beforeEach(() => {
    resetWeatherRuntimeForTest();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(HOUR_START);
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    for (const id of createdPlaceIds.splice(0)) await deletePlaceById(id);
  });

  async function forecastCached() {
    const res = await app.request("/api/v1/weather/forecast?latitude=25.03&longitude=121.56", {
      headers: { "x-forwarded-for": "192.0.2.10" },
    });
    expect(res.status).toBe(200);
    return ((await res.json()) as { cached: boolean }).cached;
  }

  it("keeps the same coordinate cached for one hour and no longer", async () => {
    fetchMock.mockImplementation(async () => Response.json(openMeteoBody));
    expect(await forecastCached()).toBe(false);
    vi.setSystemTime(HOUR_START.getTime() + 59 * MINUTE);
    expect(await forecastCached()).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.setSystemTime(HOUR_START.getTime() + 61 * MINUTE);
    expect(await forecastCached()).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("answers the 501st real request from one IP within an hour with 429", async () => {
    const call = () =>
      app.request("/api/v1/weather/places/search?q=x", { headers: { "x-forwarded-for": "192.0.2.20" } });
    const statuses: number[] = [];
    for (let index = 0; index < 500; index += 1) statuses.push((await call()).status);
    expect(new Set(statuses)).toEqual(new Set([400]));
    const limited = await call();
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: "rate_limited" });
    vi.setSystemTime(HOUR_START.getTime() + 60 * MINUTE);
    expect((await call()).status).toBe(400);
  });

  const save = (body: unknown) =>
    app.request("/api/v1/weather/places", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "192.0.2.30" },
      body: JSON.stringify(body),
    });

  it("rejects a wrong name for an OSM place that is already stored", async () => {
    const osmId = 900000000 + Math.floor(Math.random() * 99999999);
    createdPlaceIds.push(`node:${osmId}`);
    const name = `qa-${randomUUID()}`;
    fetchMock.mockImplementation(async () => Response.json(nominatimBody(osmId, name)));
    const input = { lat: 1, lon: 2, osmType: "node", osmId: String(osmId) };
    expect((await save({ ...input, name })).status).toBe(200);
    const res = await save({ ...input, name: `${name}-fake` });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid_place" });
    expect((await findPlaceRowsById(`node:${osmId}`)).map((row) => row.name)).toEqual([name]);
  });

  it("rejects an OSM id that Nominatim does not know and stores nothing", async () => {
    const osmId = 900000000 + Math.floor(Math.random() * 99999999);
    createdPlaceIds.push(`node:${osmId}`);
    fetchMock.mockImplementation(async () => Response.json([]));
    const res = await save({ lat: 1, lon: 2, osmType: "node", osmId: String(osmId), name: "nowhere" });
    expect(res.status).toBe(400);
    expect(await findPlaceRowsById(`node:${osmId}`)).toHaveLength(0);
  });
});
