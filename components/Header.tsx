"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { logout } from "@/lib/auth/authApi";
import { sessionKey, useSession } from "@/lib/auth/useAuth";

export function Header() {
    const { player, isAwaitingPlayer } = useSession();
    const router = useRouter();
    const queryClient = useQueryClient();

    const handleSignOut = async () => {
        try {
            await logout();
        } catch {
            await queryClient.invalidateQueries({ queryKey: sessionKey });
            return;
        }
        queryClient.setQueryData(sessionKey, null);
        queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKey[0] });
        router.push("/");
    };

    return (
        <header className="h-20 ">
            <div className="mx-auto flex h-full items-center justify-between px-4 sm:px-6 lg:px-10">

                <Link href="/" className="text-xl font-bold text-gray-900 hover:text-gray-700 transition-colors">
                    Parker Dashboard
                </Link>

                {player ? (
                    <div className="flex items-center gap-4">
                        <span className="text-sm text-gray-700" data-testid="player-name">
                            {player.name}
                        </span>
                        <button
                            className="rounded-md bg-black px-4 py-2 text-sm font-semibold text-white  transition-colors hover:cursor-pointer"
                            onClick={() => void handleSignOut()}
                        >
                            Sign out
                        </button>
                    </div>
                ) : isAwaitingPlayer ? null : (
                    <div className="flex items-center gap-3">
                        <Badge variant="secondary" className="text-xs">Guest</Badge>
                        <Link
                            href="/login"
                            className="rounded-md bg-black px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-gray-800"
                        >
                            Sign in
                        </Link>
                    </div>
                )}
            </div>
        </header>
    );
}
