"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { parkerFetch } from "@/lib/auth/parkerApi";
import { useSession } from "@/lib/auth/useAuth";
import { shouldShowWarning } from "@/lib/warning";

type Props = {
  weatherData: Root;
  lat: string;
  long: string;
};

function CalloutCard({ weatherData, lat, long }: Props) {
  const session = useSession();
  const warning = shouldShowWarning(weatherData);

  const summary = useQuery({
    queryKey: ["summary", session?.playerId, lat, long],
    queryFn: () =>
      parkerFetch<{ summary: string }>(
        `/weather/summary?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(long)}`,
      ),
    enabled: !!session,
    retry: false,
  });

  const loading = !!session && summary.isPending;

  const bgColor = warning ? "bg-yellow-50" : "bg-blue-50";
  const borderColor = warning ? "border-yellow-200" : "border-blue-200";
  const iconBgColor = warning ? "bg-yellow-600" : "bg-blue-600";
  const textColor = warning ? "text-yellow-900" : "text-blue-900";

  let content: React.ReactNode;
  if (!session) {
    content = (
      <>
        登入後才看得到 Weather Summary,{" "}
        <Link href="/login" className="font-semibold underline underline-offset-2">
          前往登入
        </Link>
      </>
    );
  } else if (loading) {
    content = "Generating weather summary...";
  } else if (summary.isError) {
    content = "Weather Summary 暫時無法使用,請稍後再試";
  } else {
    content = summary.data?.summary;
  }

  return (
    <div
      data-testid="weather-summary"
      data-warning={warning}
      className={`flex gap-2 p-3 border rounded-lg ${bgColor} ${borderColor}`}
    >
      <div className={`size-5 rounded-full text-white flex items-center justify-center shrink-0 mt-0.5 ${iconBgColor}`}>
        {loading ? (
          <Loader2 className="size-3 animate-spin" />
        ) : (
          <span className="text-xs">i</span>
        )}
      </div>
      <p className={`text-sm ${textColor}`}>{content}</p>
    </div>
  );
}

export default CalloutCard;
