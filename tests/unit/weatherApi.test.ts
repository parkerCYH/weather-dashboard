import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/apiError";
import { weatherFetch } from "@/lib/weatherApi";

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("weatherFetch", () => {
    it("過期後回 401 就回到登入頁", async () => {
        const assign = vi.fn();
        vi.stubGlobal("location", { assign });
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"error":"unauthorized"}', { status: 401 })));

        await expect(weatherFetch("/favorites")).rejects.toBeInstanceOf(ApiError);
        expect(assign).toHaveBeenCalledWith("/login");
    });

    it("204 回 undefined", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
        await expect(weatherFetch("/favorites/x", { method: "DELETE" })).resolves.toBeUndefined();
    });
});
