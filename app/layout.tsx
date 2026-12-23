import "./globals.css";
import { Inter } from "next/font/google";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { Header } from "@/components/Header";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { headers } from "next/headers";
import { getSessionCookie } from "better-auth/cookies";
import { SessionCookieProvider } from "@/lib/auth/sessionCookieContext";

const inter = Inter({ subsets: ["latin"] });

export const metadata = {
  title: "weather",
  description: "weather",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hasSessionCookie = getSessionCookie(await headers()) !== null;
  return (
    <html lang="en">
      <body className={inter.className}>
        <NuqsAdapter>
          <QueryProvider>
            <SessionCookieProvider hasSessionCookie={hasSessionCookie}>
              <Header />
              {children}
            </SessionCookieProvider>
          </QueryProvider>
        </NuqsAdapter>
      </body>
    </html>
  );
}
