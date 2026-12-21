import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import LocationForm from "@/components/form/location-form/LocationForm";

const push = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/hooks/useWeatherParams", () => ({
    useWeatherParams: () => [{ country: "", city: "", mode: "dropdown" }],
}));

const countrySelect = () => screen.getAllByRole("combobox")[0];
const citySelect = () => screen.getAllByRole("combobox")[1];

function choose(trigger: HTMLElement, option: string) {
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.keyDown(screen.getByRole("option", { name: option }), { key: "Enter" });
}

async function submit() {
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Go" }));
    });
}

describe("LocationForm 改選國家", () => {
    beforeAll(() => {
        Element.prototype.scrollIntoView = vi.fn();
        Element.prototype.hasPointerCapture = vi.fn(() => false);
    });

    beforeEach(() => push.mockClear());

    it("改選另一個國家後城市變回未選，送出不會跳頁", async () => {
        render(<LocationForm />);
        choose(countrySelect(), "France");
        choose(citySelect(), "Paris");
        expect(citySelect()).toHaveTextContent("Paris");

        choose(countrySelect(), "China");

        expect(citySelect()).toHaveTextContent("Select city...");
        await submit();
        expect(push).not.toHaveBeenCalled();
    });

    it("改選國家後重新選城市，送出跳到新城市的儀表板", async () => {
        render(<LocationForm />);
        choose(countrySelect(), "France");
        choose(citySelect(), "Paris");
        choose(countrySelect(), "China");
        choose(citySelect(), "Beijing");

        await submit();

        expect(push).toHaveBeenCalledExactlyOnceWith("/weather-dashboard?country=CN&city=BJ&mode=dropdown");
    });
});
