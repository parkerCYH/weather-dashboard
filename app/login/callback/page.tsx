"use client";

import type { Route } from "next";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { loginErrorMessage } from "@/lib/auth/loginError";
import { forgetReturnPath, readReturnPath } from "@/lib/auth/returnPath";
import { useSession } from "@/lib/auth/useAuth";
import { useFavoritesStore } from "@/lib/stores/favoritesStore";
import { useMountEffect } from "@/lib/hooks/useMountEffect";

function LoginFailure({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 pt-40 text-center">
      <p role="alert" className="text-sm font-medium text-red-600">
        {message}
      </p>
      <a href="/login" className="text-sm font-medium text-gray-900 underline">
        重新登入
      </a>
    </div>
  );
}

function SigningIn() {
  return (
    <div className="flex items-center justify-center px-6 pt-40 text-center">
      <p className="text-sm text-gray-500">登入中…</p>
    </div>
  );
}

function CompleteLogin() {
  const router = useRouter();
  const [returnPath] = useState(readReturnPath);

  useMountEffect(() => {
    useFavoritesStore.getState().clear();
    forgetReturnPath();
    router.replace(returnPath as Route);
  });

  return <SigningIn />;
}

function SessionGate() {
  const { player, isLoading } = useSession();

  if (isLoading) return <SigningIn />;
  if (!player) return <LoginFailure message={loginErrorMessage(null)} />;
  return <CompleteLogin />;
}

function Callback() {
  const error = useSearchParams().get("error");
  const [initialError] = useState(error);

  useMountEffect(() => {
    window.history.replaceState(window.history.state, "", window.location.pathname);
  });

  if (initialError) return <LoginFailure message={loginErrorMessage(initialError)} />;
  return <SessionGate />;
}

export default function LoginCallbackPage() {
  return (
    <Suspense>
      <Callback />
    </Suspense>
  );
}
