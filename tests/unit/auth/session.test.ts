import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/apiError";
import { parkerFetch } from "@/lib/auth/parkerApi";
import { clearSession, getSession, resetSessionCache, setSession } from "@/lib/auth/sessionStore";

const SESSION = { playerId: "p1", sessionToken: "token-1" };

beforeEach(() => {
    window.localStorage.clear();
    resetSessionCache();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("sessionStore", () => {
    it("存入後可讀回,重新載入後仍在", () => {
        setSession(SESSION);
        resetSessionCache();
        expect(getSession()).toEqual(SESSION);
    });

    it("清除後讀不到", () => {
        setSession(SESSION);
        clearSession();
        expect(getSession()).toBeNull();
        expect(window.localStorage.getItem("weather-session")).toBeNull();
    });

    it("儲存內容壞掉時當作未登入", () => {
        window.localStorage.setItem("weather-session", "{not json");
        expect(getSession()).toBeNull();
    });
});

describe("parkerFetch", () => {
    it("帶 bearer token", async () => {
        setSession(SESSION);
        const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
        vi.stubGlobal("fetch", fetchMock);

        await parkerFetch("/weather/favorites");

        const init = fetchMock.mock.calls[0][1] as RequestInit;
        expect(init.headers).toMatchObject({ Authorization: "Bearer token-1" });
    });

    it("回 401 就清掉登入狀態並回到登入頁", async () => {
        setSession(SESSION);
        const assign = vi.fn();
        vi.stubGlobal("location", { assign });
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue(new Response('{"error":"unauthorized"}', { status: 401 })),
        );

        await expect(parkerFetch("/weather/favorites")).rejects.toBeInstanceOf(ApiError);

        expect(getSession()).toBeNull();
        expect(assign).toHaveBeenCalledWith("/login");
    });

    it("登入請求的 401 不當成 session 失效", async () => {
        const assign = vi.fn();
        vi.stubGlobal("location", { assign });
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue(new Response('{"error":"invalid_credentials"}', { status: 401 })),
        );

        await expect(
            parkerFetch("/auth/sign-in", { method: "POST", body: {}, authenticated: false }),
        ).rejects.toMatchObject({ status: 401, code: "invalid_credentials" });

        expect(assign).not.toHaveBeenCalled();
    });

    it("204 回 undefined", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
        await expect(parkerFetch("/x", { method: "DELETE" })).resolves.toBeUndefined();
    });
});
