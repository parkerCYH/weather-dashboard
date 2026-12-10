import type { PlaceResult } from "@/lib/types/place";

export interface ServerPlace {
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

const COORDINATE_OSM_TYPE = "coord";

function isOsmPlace(place: Pick<PlaceResult, "osmType" | "osmId" | "source">) {
  return place.source === "Nominatim" && !!place.osmType && !!place.osmId;
}

export function placeIdOf(place: PlaceResult): string {
  if (place.id) return place.id;
  if (isOsmPlace(place)) return `${place.osmType}:${place.osmId}`;
  return `coord:${place.lat.toFixed(4)},${place.lon.toFixed(4)}`;
}

export function toFavoriteBody(place: PlaceResult) {
  const body: Record<string, string | number> = {
    name: place.name,
    lat: place.lat,
    lon: place.lon,
  };
  if (isOsmPlace(place)) {
    body.osmType = place.osmType;
    body.osmId = String(place.osmId);
    if (place.class) body.class = place.class;
    if (place.type) body.type = place.type;
  }
  return body;
}

export function fromServerPlace(place: ServerPlace): PlaceResult {
  return {
    id: place.id,
    osmType: place.osmType ?? COORDINATE_OSM_TYPE,
    osmId: place.osmId ?? place.id,
    name: place.name,
    class: place.class ?? "",
    type: place.type ?? "",
    lat: place.lat,
    lon: place.lon,
    source: place.source,
  };
}

export function samePlace(a: PlaceResult, b: PlaceResult): boolean {
  return placeIdOf(a) === placeIdOf(b);
}
