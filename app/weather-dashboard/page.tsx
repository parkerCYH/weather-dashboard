import { getCoordinates } from "@/lib/locations";
import { redirect } from "next/navigation";
import { WeatherView } from "./_cards/WeatherView";

type Props = {
  searchParams: Promise<{
    country?: string;
    city?: string;
    lat?: string;
    lon?: string;
  }>;
};

async function WeatherPage(props: Props) {
  const searchParams = await props.searchParams;
  const { country, city, lat: latParam, lon: lonParam } = searchParams;

  let lat: string;
  let long: string;
  let cityName: string;

  if (latParam && lonParam) {
    lat = latParam;
    long = lonParam;
    cityName = city || "Selected Location";
  } else if (country && city) {
    const coordinates = getCoordinates(country, city);

    if (!coordinates) {
      redirect("/?error=invalid_location&message=Could not find coordinates for selected location");
    }

    lat = coordinates.latitude.toString();
    long = coordinates.longitude.toString();
    cityName = coordinates.cityName;
  } else {
    redirect("/?error=missing_location&message=Please select a location");
  }

  return <WeatherView city={cityName} lat={lat} long={long} />;
}

export default WeatherPage;
