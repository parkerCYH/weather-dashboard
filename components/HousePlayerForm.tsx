"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, loginHousePlayer } from "@/lib/auth/parkerApi";
import { housePlayerErrorMessage } from "@/lib/auth/loginError";
import { completeLogin } from "@/lib/auth/completeLogin";
import { Button } from "./ui/button";

export function HousePlayerForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      completeLogin(await loginHousePlayer(email, password));
      router.replace("/");
    } catch (caught) {
      setError(housePlayerErrorMessage(caught instanceof ApiError ? caught.status : null));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex w-80 flex-col gap-3" aria-label="House Player 登入">
      <input
        type="email"
        aria-label="House Player email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        className="rounded-md border px-3 py-2 text-sm"
        required
      />
      <input
        type="password"
        aria-label="House Player password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        className="rounded-md border px-3 py-2 text-sm"
        required
      />
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <Button type="submit" variant="outline">
        House Player 登入
      </Button>
    </form>
  );
}
