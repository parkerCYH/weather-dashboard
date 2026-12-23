import { API_URL, WEB_URL, assertLocalApiUrl } from "./local-api";
import { acquireRunLock } from "./run-lock";

const WARM_UP_PATHS = ["/", "/login", "/login/callback", "/weather-dashboard", "/api/v1/weather/health"];

async function warmUpPages() {
    for (const path of WARM_UP_PATHS) {
        await fetch(new URL(path, WEB_URL), { redirect: "manual", signal: AbortSignal.timeout(110_000) });
    }
}

export default async function globalSetup() {
    assertLocalApiUrl(API_URL);
    await warmUpPages();
    return acquireRunLock();
}
