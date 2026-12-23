import { and, asc, count, eq, sql } from "drizzle-orm";
import { db } from "../../shared/db";
import { favorites, places } from "./schema";

type PlaceRow = typeof places.$inferSelect;

export class FavoriteLimitReached extends Error {}

export async function listFavoritePlaces(playerId: string): Promise<PlaceRow[]> {
  const rows = await db
    .select({ place: places })
    .from(favorites)
    .innerJoin(places, eq(favorites.placeId, places.id))
    .where(eq(favorites.playerId, playerId))
    .orderBy(asc(favorites.createdAt), asc(favorites.placeId));
  return rows.map((row) => row.place);
}

export async function isFavorite(playerId: string, placeId: string): Promise<boolean> {
  const [row] = await db
    .select({ placeId: favorites.placeId })
    .from(favorites)
    .where(and(eq(favorites.playerId, playerId), eq(favorites.placeId, placeId)));
  return Boolean(row);
}

export async function countFavorites(playerId: string): Promise<number> {
  const [row] = await db.select({ total: count() }).from(favorites).where(eq(favorites.playerId, playerId));
  return row?.total ?? 0;
}

export async function addFavoriteWithPlace(
  playerId: string,
  place: typeof places.$inferInsert,
  limit: number,
): Promise<PlaceRow> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`weather:favorites:${playerId}`}))`);
    const [current] = await tx.select({ total: count() }).from(favorites).where(eq(favorites.playerId, playerId));
    const [existing] = await tx
      .select({ placeId: favorites.placeId })
      .from(favorites)
      .where(and(eq(favorites.playerId, playerId), eq(favorites.placeId, place.id)));
    if (!existing && (current?.total ?? 0) >= limit) throw new FavoriteLimitReached();
    await tx.insert(places).values(place).onConflictDoNothing();
    await tx.insert(favorites).values({ playerId, placeId: place.id }).onConflictDoNothing();
    const [row] = await tx.select().from(places).where(eq(places.id, place.id));
    return row!;
  });
}

export async function deleteFavorite(playerId: string, placeId: string): Promise<boolean> {
  const rows = await db
    .delete(favorites)
    .where(and(eq(favorites.playerId, playerId), eq(favorites.placeId, placeId)))
    .returning({ placeId: favorites.placeId });
  return rows.length > 0;
}
