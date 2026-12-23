"use client";

import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useSession } from "@/lib/auth/useAuth";

export function GuestNotice() {
  const { player, isAwaitingPlayer } = useSession();
  if (player || isAwaitingPlayer) return null;
  return (
    <Alert className="mb-6">
      <AlertCircle className="h-4 w-4" />
      <AlertDescription>
        You are browsing as a guest.{" "}
        <a href="/login" className="font-semibold underline underline-offset-2">
          Sign in
        </a>{" "}
        to save your favourite locations.
      </AlertDescription>
    </Alert>
  );
}
