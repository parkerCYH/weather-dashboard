import { generateWeatherSummary } from "../ai";
import { formatError } from "../../shared/error-scrub";
import { lookupNominatim, type NominatimPlace, searchNominatim } from "./nominatim-client";
import { fetchWeather, type WeatherData, weatherDataSchema } from "./open-meteo-client";
import { findPlaceById, findPlacesByName, insertPlaceIfAbsent, type PlaceRow } from "./repository";
import type { places } from "./schema";
import { weatherRuntime } from "./store";

const SEARCH_LIMIT = 5;
const FORECAST_TTL_SECONDS = 3600;
const FORECAST_DECIMALS = 2;
const PLACE_COORDINATE_DECIMALS = 4;
export class PlaceRejected extends Error {}

export interface PlaceInput {
  osmType?: string;
  osmId?: string;
  name?: string;
  class?: string;
  type?: string;
  lat: number;
  lon: number;
}

export interface PlaceResult {
  id: string;
  osmType: string | null;
  osmId: string | null;
  name: string;
  class: string | null;
  type: string | null;
  lat: number;
  lon: number;
  source: string;
}

export function toResult(row: PlaceRow): PlaceResult {
  return {
    id: row.id,
    osmType: row.osmType,
    osmId: row.osmId,
    name: row.name,
    class: row.class,
    type: row.type,
    lat: row.lat,
    lon: row.lon,
    source: row.source,
  };
}

function round(value: number, decimals: number): number {
  return Number(value.toFixed(decimals));
}

function isOsmInput(input: PlaceInput): input is PlaceInput & { osmType: string; osmId: string } {
  return Boolean(input.osmType && input.osmId);
}

function coordinatePlaceId(lat: number, lon: number): string {
  return `coord:${lat.toFixed(PLACE_COORDINATE_DECIMALS)},${lon.toFixed(PLACE_COORDINATE_DECIMALS)}`;
}

export function placeIdOf(input: PlaceInput): string {
  if (isOsmInput(input)) return `${input.osmType}:${input.osmId}`;
  return coordinatePlaceId(round(input.lat, PLACE_COORDINATE_DECIMALS), round(input.lon, PLACE_COORDINATE_DECIMALS));
}

function fromNominatim(place: NominatimPlace): typeof places.$inferInsert {
  return { ...place, id: placeIdOf(place), source: "Nominatim" };
}

export async function resolvePlace(input: PlaceInput): Promise<typeof places.$inferInsert> {
  if (!isOsmInput(input)) {
    const lat = round(input.lat, PLACE_COORDINATE_DECIMALS);
    const lon = round(input.lon, PLACE_COORDINATE_DECIMALS);
    return {
      id: coordinatePlaceId(lat, lon),
      osmType: null,
      osmId: null,
      name: input.name ?? `${lat}, ${lon}`,
      class: input.class ?? null,
      type: input.type ?? null,
      lat,
      lon,
      source: "coordinates",
    };
  }
  const id = placeIdOf(input);
  const stored = await findPlaceById(id);
  if (stored && stored.source === "Nominatim" && (input.name === undefined || input.name === stored.name)) {
    return stored;
  }
  const found = await lookupNominatim(input.osmType, input.osmId);
  if (!found || (input.name !== undefined && input.name !== found.name)) throw new PlaceRejected();
  return fromNominatim(found);
}

export async function savePlace(input: PlaceInput): Promise<PlaceResult> {
  return toResult(await insertPlaceIfAbsent(await resolvePlace(input)));
}

async function saveSearchResults(results: NominatimPlace[], onSaveFailed: (error: Error) => void): Promise<PlaceResult[]> {
  const saved = await Promise.allSettled(results.map((place) => insertPlaceIfAbsent(fromNominatim(place))));
  return saved.flatMap((outcome) => {
    if (outcome.status === "fulfilled") return [toResult(outcome.value)];
    console.error(formatError(outcome.reason));
    onSaveFailed(outcome.reason);
    return [];
  });
}

export async function searchPlaces(
  query: string,
  onSaveFailed: (error: Error) => void,
): Promise<{ source: "database" | "nominatim"; results: PlaceResult[] }> {
  const stored = (await findPlacesByName(query, SEARCH_LIMIT)).map(toResult);
  if (stored.length >= SEARCH_LIMIT) return { source: "database", results: stored };

  const found = await saveSearchResults(await searchNominatim(query, SEARCH_LIMIT), onSaveFailed);
  const known = new Set(stored.map((place) => place.id));
  return { source: "nominatim", results: [...stored, ...found.filter((place) => !known.has(place.id))] };
}

export async function getForecast(latitude: number, longitude: number): Promise<WeatherData & { cached: boolean }> {
  const lat = round(latitude, FORECAST_DECIMALS);
  const lon = round(longitude, FORECAST_DECIMALS);
  const key = `weather:forecast:${lat}:${lon}`;
  const cached = weatherDataSchema.safeParse(await weatherRuntime.store.get(key));
  if (cached.success) return { ...cached.data, cached: true };

  const fresh = await fetchWeather(lat, lon);
  await weatherRuntime.store.set(key, fresh, FORECAST_TTL_SECONDS);
  return { ...fresh, cached: false };
}


const SUMMARY_TTL_SECONDS = 3600;

export async function getWeatherSummary(latitude: number, longitude: number): Promise<{ summary: string; cached: boolean }> {
  const lat = round(latitude, FORECAST_DECIMALS);
  const lon = round(longitude, FORECAST_DECIMALS);
  const hour = Math.floor(Date.now() / (SUMMARY_TTL_SECONDS * 1000));
  const key = `weather:summary:${lat}:${lon}:${hour}`;
  const cached = await weatherRuntime.store.get(key);
  if (typeof cached === "string" && cached !== "") return { summary: cached, cached: true };

  const summary = await generateWeatherSummary(await getForecast(lat, lon));
  await weatherRuntime.store.set(key, summary, SUMMARY_TTL_SECONDS);
  return { summary, cached: false };
}
