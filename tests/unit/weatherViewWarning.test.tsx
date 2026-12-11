import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WeatherView } from "@/app/weather-dashboard/_cards/WeatherView";
import { parkerFetch } from "@/lib/auth/parkerApi";

vi.mock("@/lib/auth/parkerApi", () => ({ parkerFetch: vi.fn() }));
vi.mock("@/app/weather-dashboard/_cards/PlaceCard", () => ({ PlaceCard: () => null }));
vi.mock("@/app/weather-dashboard/_cards/TodayOverviewCard", () => ({ TodayOverviewCard: () => null }));
vi.mock("@/app/weather-dashboard/_cards/WeatherCard", () => ({ WeatherCard: () => null }));
vi.mock("@/app/weather-dashboard/_charts/HumidityChart", () => ({ default: () => null }));
vi.mock("@/app/weather-dashboard/_charts/RainChart", () => ({ default: () => null }));
vi.mock("@/app/weather-dashboard/_charts/TempChart", () => ({ default: () => null }));
vi.mock("@/app/weather-dashboard/_charts/StatCard", () => ({
    default: ({ title, color }: { title: string; color?: string }) => (
        <div data-testid={title} data-color={color ?? ""} />
    ),
}));

function forecast(uv: number) {
    return {
        daily: { uv_index_max: [uv], temperature_2m_max: [30], temperature_2m_min: [20] },
        current_weather: { windspeed: 0, winddirection: 0 },
        hourly: { precipitation: [0], uv_index: [0] },
    };
}

function renderWith(uv: number) {
    vi.mocked(parkerFetch).mockResolvedValue(forecast(uv));
    const client = new QueryClient();
    return render(
        <QueryClientProvider client={client}>
            <WeatherView city="Taipei" lat="25" long="121" />
        </QueryClientProvider>,
    );
}

describe("WeatherView 紫外線警告", () => {
    beforeEach(() => vi.clearAllMocks());

    it("紫外線大於 7 時 UV Index 卡片標紅", async () => {
        renderWith(7.1);
        expect((await screen.findByTestId("UV Index")).dataset.color).toBe("rose");
    });

    it("紫外線等於 7 時不標紅", async () => {
        renderWith(7);
        expect((await screen.findByTestId("UV Index")).dataset.color).toBe("");
    });
});
