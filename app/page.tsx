import LocationSearchToggle from "@/components/form/LocationSearchToggle";
import FavoritesList from "@/components/favorites/FavoritesList";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { GuestNotice } from "@/components/GuestNotice";
import { AlertCircle } from "lucide-react";

type Props = {
  searchParams: Promise<{
    error?: string;
    message?: string;
  }>;
};

export default async function Home(props: Props) {
  const searchParams = await props.searchParams;
  const { error, message } = searchParams;
  return (
    <main className="min-h-[calc(100vh-var(--header-height))]  p-10 flex flex-col justify-center items-center">
      <Card className="w-full max-w-4xl mt-16">
        <CardHeader className="text-center">
          <CardTitle className="text-6xl font-bold mb-4">
            Weather Dashboard
          </CardTitle>
          <CardDescription className="text-xl">
            powered by Next.js, Tailwind CSS, shadcn/ui, Recharts +more!
          </CardDescription>
        </CardHeader>
        <Separator className="my-6" />
        <CardContent>
          <GuestNotice />
          {error && message && (
            <Alert variant="destructive" className="mb-6">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
          <LocationSearchToggle />
        </CardContent>
      </Card>
      <FavoritesList />
    </main>
  );
}
