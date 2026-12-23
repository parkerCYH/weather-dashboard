import {
  addFavoriteWithPlace,
  countFavorites,
  deleteFavorite,
  FavoriteLimitReached,
  isFavorite,
  listFavoritePlaces,
} from "./favorites-repository";
import { placeIdOf, resolvePlace, toResult, type PlaceInput, type PlaceResult } from "./service";

export const FAVORITE_LIMIT = 10;

export { FavoriteLimitReached };

export async function listFavorites(playerId: string): Promise<PlaceResult[]> {
  return (await listFavoritePlaces(playerId)).map(toResult);
}

export async function addFavorite(
  playerId: string,
  input: PlaceInput,
): Promise<{ place: PlaceResult; created: boolean }> {
  const id = placeIdOf(input);
  const existing = await isFavorite(playerId, id);
  if (!existing && (await countFavorites(playerId)) >= FAVORITE_LIMIT) throw new FavoriteLimitReached();
  const place = await resolvePlace(input);
  return { place: toResult(await addFavoriteWithPlace(playerId, place, FAVORITE_LIMIT)), created: !existing };
}

export async function removeFavorite(playerId: string, placeId: string): Promise<boolean> {
  return deleteFavorite(playerId, placeId);
}
