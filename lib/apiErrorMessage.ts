import { ApiError } from "@/lib/auth/parkerApi";

export function apiErrorMessage(error: unknown): string {
    if (error instanceof ApiError && error.status === 429) {
        return "請求太頻繁,請稍後再試";
    }
    return "資料載入失敗,請稍後再試";
}
