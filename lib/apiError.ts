export class ApiError extends Error {
  constructor(
    readonly status: number | null,
    readonly code: string | null,
  ) {
    super(`API request failed: ${status ?? "network"} ${code ?? ""}`.trim());
  }
}
