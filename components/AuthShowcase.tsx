"use client";

import { googleLoginUrl } from "@/lib/auth/parkerApi";
import { Button } from "./ui/button";

export function AuthShowcase() {
  return (
    <Button
      className="w-80 hover:cursor-pointer"
      variant="default"
      onClick={() => window.location.assign(googleLoginUrl())}
    >
      Continue with Google
    </Button>
  );
}
