export interface Session {
  playerId: string;
  sessionToken: string;
}

const STORAGE_KEY = "weather-session";
const listeners = new Set<() => void>();
let cache: Session | null | undefined;

function readStorage(): Session | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Session>;
    if (typeof parsed.sessionToken !== "string" || typeof parsed.playerId !== "string") {
      return null;
    }
    return { playerId: parsed.playerId, sessionToken: parsed.sessionToken };
  } catch {
    return null;
  }
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  if (cache === undefined) cache = readStorage();
  return cache;
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function setSession(session: Session) {
  cache = session;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  emit();
}

export function clearSession() {
  cache = null;
  window.localStorage.removeItem(STORAGE_KEY);
  emit();
}

export function subscribeSession(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetSessionCache() {
  cache = undefined;
}
