"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ApiError } from "@/lib/apiError";
import { exchangeLoginCode } from "@/lib/auth/parkerApi";
import { exchangeErrorMessage, loginErrorMessage } from "@/lib/auth/loginError";
import { completeLogin } from "@/lib/auth/completeLogin";
import { useMountEffect } from "@/lib/hooks/useMountEffect";

function Callback() {
  const router = useRouter();
  const params = useSearchParams();
  const code = params.get("code");
  const error = params.get("error");
  const [exchangeFailure, setExchangeFailure] = useState<string | null>(null);
  const failure = error || !code ? loginErrorMessage(error) : exchangeFailure;

  useMountEffect(() => {
    window.history.replaceState(window.history.state, "", window.location.pathname);
    if (!code || error) return;
    exchangeLoginCode(code)
      .then((session) => {
        completeLogin(session);
        router.replace("/");
      })
      .catch((caught: unknown) => {
        setExchangeFailure(
          caught instanceof ApiError
            ? exchangeErrorMessage(caught.status, caught.code)
            : loginErrorMessage(null),
        );
      });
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
