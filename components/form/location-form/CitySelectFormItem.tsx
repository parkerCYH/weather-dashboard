"use client";

import { getCitiesByCountry } from "@/lib/locations";
import { useFormContext, useWatch } from "react-hook-form";
import { LocationFormData, LOCATION_FORM_FIELDS } from "./constants";
import { FormField } from "@/components/ui/form";
import { Select } from "@/components/ui/select";

function CitySelectFormItem() {
  const { control, setValue } = useFormContext<LocationFormData>();
  const value = useWatch({ name: LOCATION_FORM_FIELDS.CITY_CODE, control });
  const countryCode = useWatch({ name: LOCATION_FORM_FIELDS.COUNTRY_CODE, control });

  const cityOptions = countryCode ? getCitiesByCountry(countryCode) : [];

  return (
    <FormField
      name={LOCATION_FORM_FIELDS.CITY_CODE}
      label="City"
      rules={{ required: "City is required" }}
    >
      <Select
        value={value}
        onValueChange={(newValue) =>
          setValue(LOCATION_FORM_FIELDS.CITY_CODE, newValue)
        }
        options={cityOptions}
        placeholder={countryCode ? "Select city..." : "Select country first..."}
        disabled={!countryCode}
      />
    </FormField>
  );
}

export default CitySelectFormItem;
