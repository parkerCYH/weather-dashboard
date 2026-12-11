import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SearchInput from "@/components/form/SearchInput";
import { parkerFetch } from "@/lib/auth/parkerApi";

vi.mock("@/lib/auth/parkerApi", () => ({ parkerFetch: vi.fn() }));

function mount() {
    const client = new QueryClient();
    return render(
        <QueryClientProvider client={client}>
            <SearchInput />
        </QueryClientProvider>,
    );
}

describe("SearchInput", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.mocked(parkerFetch).mockResolvedValue({ results: [] });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    it("計時器到期後會發出搜尋請求", async () => {
        const view = mount();
        fireEvent.change(view.getByPlaceholderText(/Search a place/i), { target: { value: "taipei" } });
        await act(async () => {
            await vi.advanceTimersByTimeAsync(800);
        });
        expect(parkerFetch).toHaveBeenCalledTimes(1);
    });

    it("輸入後馬上卸載，計時器到期時不發出搜尋請求", async () => {
        const view = mount();
        fireEvent.change(view.getByPlaceholderText(/Search a place/i), { target: { value: "taipei" } });
        view.unmount();
        await act(async () => {
            await vi.advanceTimersByTimeAsync(800);
        });
        expect(parkerFetch).not.toHaveBeenCalled();
    });

    it("輸入後卸載，待處理的計時器被清掉", () => {
        const view = mount();
        const baseline = vi.getTimerCount();
        fireEvent.change(view.getByPlaceholderText(/Search a place/i), { target: { value: "taipei" } });
        expect(vi.getTimerCount()).toBe(baseline + 1);
        view.unmount();
        expect(vi.getTimerCount()).toBe(baseline);
    });
});
