import { isPublicApiNotFound } from "./api-client";

export function shouldShowLocalApiSetupFallback(error: unknown, path: string) {
  if (process.env.NODE_ENV === "production") return false;
  if (path !== "/") return false;
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("fetch failed") ||
    message.includes("ECONNREFUSED") ||
    isPublicApiNotFound(error)
  );
}
