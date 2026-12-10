"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import HumidityChart from "@/app/weather-dashboard/_charts/HumidityChart";
import RainChart from "@/app/weather-dashboard/_charts/RainChart";
import StatCard from "@/app/weather-dashboard/_charts/StatCard";
import TempChart from "@/app/weather-dashboard/_charts/TempChart";
import { parkerFetch } from "@/lib/auth/parkerApi";
import { UV_INDEX_WARNING } from "@/lib/warning";
import { apiErrorMessage } from "@/lib/apiErrorMessage";
import { PlaceCard } from "./PlaceCard";
import { TodayOverviewCard } from "./TodayOverviewCard";
import { WeatherCard } from "./WeatherCard";

type Props = {
  city: string;
  lat: string;
  long: string;
};

export function WeatherView({ city, lat, long }: Props) {
  const { data: results, isPending, isError, error } = useQuery({
    queryKey: ["forecast", lat, long],
    queryFn: () =>
      parkerFetch<Root>(
        `/weather/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(long)}`,
        { authenticated: false },
      ),
    retry: false,
  });

  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex min-h-screen flex-col items-center gap-3 pt-40">
        <p role="alert" className="text-sm font-medium text-red-600">
          {apiErrorMessage(error)}
        </p>
        <Link href="/" className="text-sm font-medium text-gray-900 underline">
          回首頁
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen md:flex-row">
      <div className="p-5 lg:p-10 text-gray-900 w-full md:w-96 shrink-0 space-y-4">
        <PlaceCard city={city} lat={lat} long={long} />
        <WeatherCard results={results} />
      </div>
      <div className="flex-1 p-5 lg:p-10 space-y-4">
        <TodayOverviewCard weatherData={results} lat={lat} long={long} />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          <StatCard
            title="Maximum Temperature"
            metric={`${results.daily.temperature_2m_max?.[0].toFixed(1)}`}
          />
          <StatCard
            title="Minimum Temperature"
            metric={`${results.daily.temperature_2m_min?.[0].toFixed(1)}`}
          />

          <StatCard
            title="UV Index"
            metric={results.daily.uv_index_max?.[0].toFixed(1)}
            {...(results.daily.uv_index_max?.[0] > UV_INDEX_WARNING ? { color: "rose" as const } : {})}
          />

          <StatCard
            title="Wind Speed"
            metric={`${results.current_weather.windspeed.toFixed(1)}m/s`}
          />
          <StatCard
            title="Wind Direction"
            metric={`${results.current_weather.winddirection.toFixed(1)}°`}
          />

        </div>

        <ChartBlock results={results} />
      </div>
    </div>
  );
}

const ChartBlock = ({ results }: { results: Root }) => {
  return (
    <div className="space-y-4">
      <TempChart results={results} />
      <RainChart results={results} />
      <HumidityChart results={results} />
    </div>
  );
};
