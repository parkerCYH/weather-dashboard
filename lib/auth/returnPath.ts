const STORAGE_KEY = "weather-login-return-path";
const HOME_PATH = "/";

export function rememberReturnPath(): void {
  const { pathname, search } = window.location;
  window.sessionStorage.setItem(STORAGE_KEY, `${pathname}${search}`);
}

export function readReturnPath(): string {
  return window.sessionStorage.getItem(STORAGE_KEY) ?? HOME_PATH;
}

export function forgetReturnPath(): void {
  window.sessionStorage.removeItem(STORAGE_KEY);
}
