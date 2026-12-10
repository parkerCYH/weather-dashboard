import { randomUUID } from "node:crypto";
import { API_URL, WEB_URL, assertLocalApiUrl } from "./local-api";

export interface HousePlayer {
    playerId: string;
    email: string;
    password: string;
    sessionToken: string;
}

const base = () => `${assertLocalApiUrl(API_URL).origin}/api/v1`;
const json = { "Content-Type": "application/json" };

export async function createHousePlayer(): Promise<HousePlayer> {
    const created = await fetch(`${base()}/auth/house-player`, { method: "POST", headers: json, body: "{}" });
    if (!created.ok) throw new Error(`建立 House Player 失敗:${created.status}`);
    const { playerId, email, password } = (await created.json()) as {
        playerId: string;
        email: string;
        password: string;
    };
    const login = await fetch(`${base()}/auth/house-player/login`, {
        method: "POST",
        headers: { ...json, Referer: `${WEB_URL}/login` },
        body: JSON.stringify({ email, password }),
    });
    if (!login.ok) throw new Error(`House Player 登入失敗:${login.status}`);
    const { sessionToken } = (await login.json()) as { sessionToken: string };
    return { playerId, email, password, sessionToken };
}

export async function deleteHousePlayers(playerIds: string[]) {
    await fetch(`${base()}/auth/house-player/delete`, {
        method: "POST",
        headers: json,
        body: JSON.stringify({ playerIds }),
    });
}

const coordinateOffsets = new Map<string, number>();

function coordinateOffsetOf(playerId: string) {
    let offset = coordinateOffsets.get(playerId);
    if (offset === undefined) {
        offset = Math.floor(Math.random() * 6000) / 100;
        coordinateOffsets.set(playerId, offset);
    }
    return offset;
}

export function addFavorite(player: HousePlayer, name: string, index: number) {
    return fetch(`${base()}/weather/favorites`, {
        method: "POST",
        headers: { ...json, Authorization: `Bearer ${player.sessionToken}` },
        body: JSON.stringify({ name, lat: 10 + coordinateOffsetOf(player.playerId) + index * 0.01, lon: 20 + coordinateOffsetOf(player.playerId) + index * 0.01 }),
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

export function uniqueName(prefix: string) {
    return `${prefix}-${randomUUID().slice(0, 8)}`;
}
