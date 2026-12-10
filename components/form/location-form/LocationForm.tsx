"use client";

import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import CitySelectFormItem from "./CitySelectFormItem";
import CountrySelectFormItem from "./CountrySelectFormItem";
import { LocationFormData } from "./constants";
import { useRouter } from "next/navigation";
import { useWeatherParams } from "@/lib/hooks/useWeatherParams";

function LocationForm() {
  const router = useRouter();
  const [{ country, city, mode }] = useWeatherParams();

  const form = useForm<LocationFormData>({
    mode: "onChange",
    defaultValues: {
      countryCode: country,
      cityCode: city,
    },
  });

  const onSubmit = (data: LocationFormData) => {
    if (!data.countryCode || !data.cityCode) return;
    router.push(
      `/weather-dashboard?country=${data.countryCode}&city=${data.cityCode}&mode=${mode}`
    );
  };

  return (
    <Form form={form} onSubmit={onSubmit} className="space-y-4">
      <CountrySelectFormItem />

      <CitySelectFormItem />

      <Button
        type="submit"
        className="w-full mt-4 bg-white text-black"
        variant="default"
      >
        Go
      </Button>
    </Form>
  );
}

export default LocationForm;
