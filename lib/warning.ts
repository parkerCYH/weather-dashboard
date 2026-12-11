export const UV_INDEX_WARNING = 7;
export const WIND_SPEED_WARNING = 20;
export const RAIN_24H_WARNING = 10;

export function isUvWarning(uvIndex: number): boolean {
  return uvIndex > UV_INDEX_WARNING;
}

export function shouldShowWarning(weatherData: Root): boolean {
  const uvIndex = weatherData.daily.uv_index_max[0];
  const windSpeed = weatherData.current_weather.windspeed;
  const precipitation = weatherData.hourly.precipitation
    .slice(0, 24)
    .reduce((sum, value) => sum + value, 0);

  return (
    isUvWarning(uvIndex) ||
    windSpeed > WIND_SPEED_WARNING ||
    precipitation > RAIN_24H_WARNING
  );
}
