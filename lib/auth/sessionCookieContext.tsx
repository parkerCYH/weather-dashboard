"use client";

import { createContext } from "react";

export const SessionCookieContext = createContext(false);

export function SessionCookieProvider({
    hasSessionCookie,
    children,
}: {
    hasSessionCookie: boolean;
    children: React.ReactNode;
}) {
    return <SessionCookieContext value={hasSessionCookie}>{children}</SessionCookieContext>;
}
