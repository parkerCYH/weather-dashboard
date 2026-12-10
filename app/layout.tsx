import "./globals.css";
import { Inter } from "next/font/google";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { Header } from "@/components/Header";
import { NuqsAdapter } from "nuqs/adapters/next/app";

const inter = Inter({ subsets: ["latin"] });

export const metadata = {
  title: "weather",
  description: "weather",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <NuqsAdapter>
          <QueryProvider>
            <Header />
            {children}
          </QueryProvider>
        </NuqsAdapter>
      </body>
    </html>
  );
}
