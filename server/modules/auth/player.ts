import { db } from "../../shared/db";
import { accounts, players } from "./schema";

export const PROVIDER_ID = "parker";

export interface Profile {
  sub: string;
  email: string;
  name: string;
  picture?: string | null;
}

export async function upsertPlayer(profile: Profile) {
  const fields = {
    email: profile.email.toLowerCase(),
    name: profile.name,
    image: profile.picture ?? null,
    updatedAt: new Date(),
  };
  await db
    .insert(players)
    .values({ id: profile.sub, ...fields })
    .onConflictDoUpdate({ target: players.id, set: fields });
}

export async function upsertPlayerWithAccount(profile: Profile) {
  await upsertPlayer(profile);
  await db
    .insert(accounts)
    .values({
      id: `${PROVIDER_ID}:${profile.sub}`,
      accountId: profile.sub,
      providerId: PROVIDER_ID,
      userId: profile.sub,
    })
    .onConflictDoNothing();
}
