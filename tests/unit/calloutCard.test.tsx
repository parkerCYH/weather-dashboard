import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CalloutCard from "@/app/weather-dashboard/_cards/CalloutCard";
import { weatherFetch } from "@/lib/weatherApi";
import { useSession } from "@/lib/auth/useAuth";

vi.mock("@/lib/weatherApi", () => ({ weatherFetch: vi.fn() }));
vi.mock("@/lib/auth/useAuth", () => ({ useSession: vi.fn() }));
vi.mock("@/lib/warning", () => ({ shouldShowWarning: () => false }));

function mount() {
    const client = new QueryClient();
    return render(
        <QueryClientProvider client={client}>
            <CalloutCard weatherData={{} as Root} lat="25" long="121" />
        </QueryClientProvider>,
    );
}

describe("CalloutCard", () => {
    beforeEach(() => vi.clearAllMocks());

    it("guest 看到登入提示，不拿建議", () => {
        vi.mocked(useSession).mockReturnValue({ player: null, isLoading: false, isAwaitingPlayer: false });
        mount();
        expect(screen.getByTestId("weather-summary")).toHaveTextContent("登入後才看得到 Weather Summary");
        expect(screen.getByRole("link", { name: "前往登入" })).toHaveAttribute("href", "/login");
        expect(weatherFetch).not.toHaveBeenCalled();
    });

    it("已登入先顯示 loading,拿到後顯示建議", async () => {
        vi.mocked(useSession).mockReturnValue({ player: { id: "p", email: "p@example.test", name: "p" }, isLoading: false, isAwaitingPlayer: false });
        vi.mocked(weatherFetch).mockResolvedValue({ summary: "今天適合出門散步" });
        mount();
        expect(screen.getByTestId("weather-summary")).toHaveTextContent("Generating weather summary...");
        expect(await screen.findByText("今天適合出門散步")).toBeInTheDocument();
        expect(weatherFetch).toHaveBeenCalledExactlyOnceWith("/summary?latitude=25&longitude=121");
    });
});
