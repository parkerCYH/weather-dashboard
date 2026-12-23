"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { fetchPlayer } from "@/lib/auth/authApi";
import { loginErrorMessage } from "@/lib/auth/loginError";
import { sessionKey } from "@/lib/auth/useAuth";
import { useFavoritesStore } from "@/lib/stores/favoritesStore";
import { useMountEffect } from "@/lib/hooks/useMountEffect";

function Callback() {
  const router = useRouter();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const error = params.get("error");
  const [sessionFailure, setSessionFailure] = useState<string | null>(null);
  const failure = error ? loginErrorMessage(error) : sessionFailure;

  useMountEffect(() => {
    window.history.replaceState(window.history.state, "", window.location.pathname);
    if (error) return;
    fetchPlayer()
      .then((player) => {
        if (!player) {
          setSessionFailure(loginErrorMessage(null));
          return;
        }
        useFavoritesStore.getState().clear();
        queryClient.setQueryData(sessionKey, player);
        router.replace("/");
      })
      .catch(() => setSessionFailure(loginErrorMessage(null)));
  });

  if (failure) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-6 pt-40 text-center">
        <p role="alert" className="text-sm font-medium text-red-600">
          {failure}
        </p>
        <a href="/login" className="text-sm font-medium text-gray-900 underline">
          重新登入
        </a>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center px-6 pt-40 text-center">
      <p className="text-sm text-gray-500">登入中…</p>
    </div>
  );
}

export default function LoginCallbackPage() {
  return (
    <Suspense>
      <Callback />
    </Suspense>
  );
}
