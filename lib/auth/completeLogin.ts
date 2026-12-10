import { setSession, type Session } from "@/lib/auth/sessionStore";
import { useFavoritesStore } from "@/lib/stores/favoritesStore";

export function completeLogin(session: Session) {
  useFavoritesStore.getState().clear();
  setSession(session);
}
