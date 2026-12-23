"use client";

import { useState } from "react";
import { requestLoginUrl } from "@/lib/auth/authApi";
import { LOGIN_SERVICE_UNREACHABLE_MESSAGE } from "@/lib/auth/loginError";
import { Button } from "./ui/button";

export function AuthShowcase() {
  const [isPending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const startLogin = async () => {
    setPending(true);
    setFailure(null);
    try {
      window.location.assign(await requestLoginUrl());
    } catch {
      setFailure(LOGIN_SERVICE_UNREACHABLE_MESSAGE);
      setPending(false);
    }
  };

  return (
    <>
      <Button
        className="w-80 hover:cursor-pointer"
        variant="default"
        disabled={isPending}
        onClick={() => void startLogin()}
      >
        Continue with Google
      </Button>
      {failure && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {failure}
        </p>
      )}
    </>
  );
}
