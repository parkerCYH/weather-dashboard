import { createServer } from "node:http";

const port = Number(process.env.OPEN_METEO_STUB_PORT);
const HOURS = 24;
const requests: string[] = [];

const filled = (value: number) => Array.from({ length: HOURS }, () => value);
const hours = Array.from({ length: HOURS }, (_, i) => `2026-12-10T${String(i).padStart(2, "0")}:00`);

const body = {
    latitude: 25.05,
    longitude: 121.53,
    elevation: 10,
    timezone: "Asia/Taipei",
    timezone_abbreviation: "CST",
    utc_offset_seconds: 28800,
    generationtime_ms: 1,
    current: { temperature_2m: 25, wind_speed_10m: 5, wind_direction_10m: 90, weather_code: 1, is_day: 1 },
    hourly_units: { time: "iso8601", temperature_2m: "°C", relative_humidity_2m: "%" },
    hourly: {
        time: hours,
        temperature_2m: filled(25),
        relative_humidity_2m: filled(60),
        dewpoint_2m: filled(15),
        apparent_temperature: filled(24),
        precipitation_probability: filled(10),
        precipitation: filled(0),
        rain: filled(0),
        showers: filled(0),
        snowfall: filled(0),
        snow_depth: filled(0),
        is_day: filled(1),
        uv_index: filled(3),
        uv_index_clear_sky: filled(4),
    },
    daily_units: { time: "iso8601", temperature_2m_max: "°C" },
    daily: {
        time: ["2026-12-10"],
        weather_code: [1],
        temperature_2m_max: [29],
        temperature_2m_min: [21],
        apparent_temperature_max: [28],
        apparent_temperature_min: [20],
        sunrise: ["2026-12-10T06:30"],
        sunset: ["2026-12-10T17:00"],
        uv_index_max: [5],
        uv_index_clear_sky_max: [6],
    },
};

createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    response.setHeader("Content-Type", "application/json");
    if (url.pathname === "/health") {
        response.end("{}");
        return;
    }
    if (url.pathname === "/__requests") {
        response.end(JSON.stringify(requests));
        return;
    }
    requests.push(`${url.pathname}${url.search}`);
    response.end(JSON.stringify(body));
}).listen(port, "127.0.0.1");
