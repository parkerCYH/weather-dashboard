import { afterEach, describe, expect, it, vi } from "vitest";
import { logout, requestLoginUrl } from "@/lib/auth/authApi";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("authApi", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("登入服務連不上時不送出登入", async () => {
        const fetchMock = vi.fn().mockResolvedValue(json({ reachable: false }));
        vi.stubGlobal("fetch", fetchMock);
        await expect(requestLoginUrl()).rejects.toMatchObject({ status: null });
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("向自己的後端拿登入網址", async () => {
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(json({ reachable: true }))
            .mockResolvedValueOnce(json({ url: "http://login.test/authorize" }));
        vi.stubGlobal("fetch", fetchMock);
        await expect(requestLoginUrl()).resolves.toBe("http://login.test/authorize");
        const [path, init] = fetchMock.mock.calls[1]!;
        expect(path).toBe("/api/v1/weather/auth/sign-in/social");
        expect(JSON.parse(init.body)).toMatchObject({ provider: "parker", callbackURL: "/login/callback" });
    });

    it("登出打自己的後端,不帶 Authorization", async () => {
        const fetchMock = vi.fn().mockResolvedValue(json({ success: true }));
        vi.stubGlobal("fetch", fetchMock);
        await logout();
        const [path, init] = fetchMock.mock.calls[0]!;
        expect(path).toBe("/api/v1/weather/auth/sign-out");
        expect(init.method).toBe("POST");
        expect(init.headers).not.toHaveProperty("Authorization");
    });
});
