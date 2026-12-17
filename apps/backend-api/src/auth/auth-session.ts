import type { CookieOptions } from "express";

export const ADMIN_SESSION_COOKIE = "taskedin_admin_session";
export const ADMIN_SESSION_COOKIE_PATH = "/api/v1";

const millisecondsPerDay = 24 * 60 * 60 * 1000;

export function buildAdminSessionCookieOptions(input: {
  nodeEnv: string;
  rememberMe: boolean;
  rememberMeDays: number;
}): CookieOptions {
  return {
    httpOnly: true,
    maxAge: input.rememberMe ? input.rememberMeDays * millisecondsPerDay : undefined,
    path: ADMIN_SESSION_COOKIE_PATH,
    sameSite: "strict",
    secure: input.nodeEnv === "production"
  };
}

export function readCookieValue(cookieHeader: string | undefined, name: string) {
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue;

    const value = part.slice(separator + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }

  return null;
}
