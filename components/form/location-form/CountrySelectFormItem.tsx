"use client";

import { getAllCountries } from "@/lib/locations";
import { useFormContext, useWatch } from "react-hook-form";
import { LocationFormData, LOCATION_FORM_FIELDS } from "./constants";
import { FormField } from "@/components/ui/form";
import { Select } from "@/components/ui/select";

const countryOptions = getAllCountries();

function CountrySelectFormItem() {
  const { control, setValue } = useFormContext<LocationFormData>();
  const countryCode = useWatch({ name: LOCATION_FORM_FIELDS.COUNTRY_CODE, control });

  return (
    <FormField
      name={LOCATION_FORM_FIELDS.COUNTRY_CODE}
      label="Country"
      rules={{ required: "Country is required" }}
    >
      <Select
        value={countryCode}
        onValueChange={(newValue) => {
          setValue(LOCATION_FORM_FIELDS.COUNTRY_CODE, newValue);
          setValue(LOCATION_FORM_FIELDS.CITY_CODE, "");
        }}
        options={countryOptions}
        placeholder="Select country..."
      />
    </FormField>
  );
}

export default CountrySelectFormItem;
