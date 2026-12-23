import { eq } from "drizzle-orm";
import { db } from "../../shared/db";
import { players, sessions } from "./schema";

export async function setSessionExpiry(userId: string, expiresAt: Date) {
  await db.update(sessions).set({ expiresAt }).where(eq(sessions.userId, userId));
}

export async function findSessionExpiry(userId: string) {
  const [row] = await db.select().from(sessions).where(eq(sessions.userId, userId));
  return row!.expiresAt;
}

export async function findPlayerRows(id: string) {
  return db.select().from(players).where(eq(players.id, id));
}
