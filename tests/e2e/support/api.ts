import { randomUUID } from "node:crypto";
import { API_URL, assertLocalApiUrl } from "./local-api";

export interface HousePlayer {
    playerId: string;
    email: string;
    sessionToken: string;
}

const base = () => `${assertLocalApiUrl(API_URL).origin}/api/v1`;
const json = { "Content-Type": "application/json" };

export async function createHousePlayer(): Promise<HousePlayer> {
    const created = await fetch(`${base()}/auth/house-player`, {
        method: "POST",
        headers: json,
        body: JSON.stringify({ app: "weather" }),
    });
    if (!created.ok) throw new Error(`建立 House Player 失敗:${created.status}`);
    return (await created.json()) as HousePlayer;
}

export async function deleteHousePlayers(playerIds: string[]) {
    if (playerIds.length === 0) return;
    const response = await fetch(`${base()}/auth/house-player/delete`, {
        method: "POST",
        headers: json,
        body: JSON.stringify({ playerIds }),
    });
    if (!response.ok) throw new Error(`刪除 House Player 失敗:${response.status}`);
}

export interface FixedPlace {
    name: string;
    lat: number;
    lon: number;
}

export function addFavorite(player: HousePlayer, place: FixedPlace) {
    return fetch(`${base()}/weather/favorites`, {
        method: "POST",
        headers: { ...json, Authorization: `Bearer ${player.sessionToken}` },
        body: JSON.stringify(place),
    });
}

export async function apiStatus(path: string, sessionToken: string, method = "GET") {
    const response = await fetch(`${base()}${path}`, {
        method,
        headers: { Authorization: `Bearer ${sessionToken}` },
    });
    return response.status;
}

export async function createLoginCode(): Promise<{ code: string; cleanup: () => Promise<void> }> {
    const created = await fetch(`${base()}/admin/house-player`, {
        method: "POST",
        headers: json,
        body: JSON.stringify({ name: `e2e-${randomUUID()}` }),
    });
    if (!created.ok) throw new Error(`建立後台 House Player 失敗:${created.status}`);
    const { userId } = (await created.json()) as { userId: string };
    const issued = await fetch(`${base()}/admin/house-player/login-code`, {
        method: "POST",
        headers: json,
        body: JSON.stringify({ userId }),
    });
    if (!issued.ok) throw new Error(`產生一次性代碼失敗:${issued.status}`);
    const { code } = (await issued.json()) as { code: string };
    return {
        code,
        cleanup: async () => {
            await fetch(`${base()}/admin/house-player/delete`, {
                method: "POST",
                headers: json,
                body: JSON.stringify({ userIds: [userId] }),
            });
        },
    };
}
