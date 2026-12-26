// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PlaceSearchItem from "@/components/form/PlaceSearchItem";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => new Promise(() => {}) }) }));
vi.mock("@/lib/hooks/useWeatherParams", () => ({ useWeatherParams: () => [{ mode: "hourly" }] }));
vi.mock("@/lib/hooks/useFavorites", () => ({
    useIsFavorite: () => false,
    useIsAtFavoritesLimit: () => false,
    useAddFavorite: () => ({ addFavorite: vi.fn(), errorMessage: null }),
    useRemoveFavorite: () => ({ removeFavorite: vi.fn() }),
}));

const place = {
    id: "relation:1",
    osmType: "relation",
    osmId: "1",
    name: "Rowtown",
    class: "boundary",
    type: "administrative",
    lat: 25,
    lon: 121,
    source: "Nominatim",
} as const;

function mount() {
    return render(
        <QueryClientProvider client={new QueryClient()}>
            <PlaceSearchItem place={place} isFirst isLast />
        </QueryClientProvider>,
    );
}

describe("PlaceSearchItem", () => {
    it("沒有任何按鈕包在另一個按鈕裡", () => {
        const view = mount();
        expect(view.container.querySelectorAll("button")).toHaveLength(2);
        expect(view.container.querySelector("button button")).toBeNull();
    });

    it("看天氣按鈕的名稱讀得出地點名稱,不含星號名稱", () => {
        const view = mount();
        const button = view.getByRole("button", { name: /Rowtown/ });
        expect(button.textContent).not.toMatch(/favorites/i);
        expect(button.querySelector("[aria-label]")).toBeNull();
    });

    it("載入天氣頁時圖示換成轉圈、整列變淡、看天氣不能再點", async () => {
        const view = mount();
        const button = view.getByRole("button", { name: /Rowtown/ }) as HTMLButtonElement;
        fireEvent.click(button);
        await waitFor(() => expect(button.querySelector(".animate-spin")).not.toBeNull());
        expect(button.disabled).toBe(true);
        expect(button.parentElement!.className).toContain("opacity-50");
    });
});
