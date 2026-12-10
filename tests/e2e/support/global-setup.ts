import { API_URL, assertLocalApiUrl } from "./local-api";
import { acquireRunLock } from "./run-lock";

export default function globalSetup() {
    assertLocalApiUrl(API_URL);
    return acquireRunLock();
}
