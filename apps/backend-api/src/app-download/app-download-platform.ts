import type { AppDownloadPlatform } from "@taskedin/shared-types-validation";

const automatedUserAgentPattern =
  /(?:bot|crawler|spider|slurp|bingpreview|facebookexternalhit|headless|curl|wget)/i;

export function classifyAppDownloadPlatform(userAgent?: string): AppDownloadPlatform {
  if (!userAgent?.trim() || automatedUserAgentPattern.test(userAgent)) return "other";
  if (/android/i.test(userAgent)) return "android";
  if (/(?:iphone|ipad|ipod)/i.test(userAgent)) return "ios";
  if (/macintosh/i.test(userAgent) && /mobile/i.test(userAgent)) return "ios";
  return "other";
}
