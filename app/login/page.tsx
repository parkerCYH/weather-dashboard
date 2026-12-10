import { AuthShowcase } from "@/components/AuthShowcase";
import { HousePlayerForm } from "@/components/HousePlayerForm";
import Link from "next/link";

export default function LoginPage() {
  return (
    <main className="flex flex-col items-center justify-center">
      <div className="container flex flex-col items-center justify-center gap-12 px-16 py-16 pt-40">
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 sm:text-[2rem]">
          Log in to Dashboard
        </h1>
        <div className="flex flex-col items-center gap-4">
          <AuthShowcase />
          {process.env.NODE_ENV === "development" && <HousePlayerForm />}
          <Link
            href="/"
            className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
          >
            Continue as Guest →
          </Link>
        </div>
      </div>
    </main>
  );
}
