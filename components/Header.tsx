"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { fetchMe, logout } from "@/lib/auth/parkerApi";
import { useSession } from "@/lib/auth/useAuth";

export function Header() {
    const session = useSession();
    const router = useRouter();
    const queryClient = useQueryClient();
    const me = useQuery({
        queryKey: ["me", session?.playerId],
        queryFn: fetchMe,
        enabled: !!session,
        retry: false,
    });

    const handleSignOut = async () => {
        await logout();
        queryClient.clear();
        router.push("/");
    };

    return (
        <header className="h-20 ">
            <div className="mx-auto flex h-full items-center justify-between px-4 sm:px-6 lg:px-10">

                <Link href="/" className="text-xl font-bold text-gray-900 hover:text-gray-700 transition-colors">
                    Parker Dashboard
                </Link>

                {session ? (
                    <div className="flex items-center gap-4">
                        <span className="text-sm text-gray-700" data-testid="player-name">
                            {me.data?.name}
                        </span>
                        <button
                            className="rounded-md bg-black px-4 py-2 text-sm font-semibold text-white  transition-colors hover:cursor-pointer"
                            onClick={() => void handleSignOut()}
                        >
                            Sign out
                        </button>
                    </div>
                ) : (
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
